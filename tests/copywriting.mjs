// Run against a dedicated test database and the course sample workbook.
// COPYWRITING_TEST_URL must point to the frontend used by the backend's form runner.
import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'

const base = process.env.COPYWRITING_TEST_URL
const file = process.env.COPYWRITING_TEST_XLSX
if (!base || !file) throw new Error('请设置 COPYWRITING_TEST_URL 和 COPYWRITING_TEST_XLSX，并使用独立测试库')
const browser = await chromium.launch({ channel: process.env.COPYWRITING_BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const runResponse = await page.request.post(base + '/api/runs')
  assert.equal(runResponse.status(), 200)
  const runId = (await runResponse.json()).data.runId
  await page.goto(base + '/copywriting?runId=' + runId)
  await page.getByLabel('Excel 样表').setInputFiles(file)
  await page.getByLabel('来源及使用授权').fill('课程联调测试')
  await page.getByRole('button', { name: '导入 Excel' }).click()
  await expect(page.getByText('总行数 30', { exact: true })).toBeVisible()
  const batch = await page.getByLabel('当前批次').inputValue()
  const url = base + '/api/runs/' + runId + '/copywriting/batches/' + batch
  const lines = async () => (await (await page.request.get(url + '/rows')).json()).data
  const imported = await lines()
  const repeated = imported.filter(r => [12,13,22].includes(r.rowNo))
  assert.equal(new Set(repeated.map(r => r.id)).size, 3)
  assert.equal(new Set(repeated.map(r => r.originalText)).size, 1)
  assert.equal(imported.find(r => r.originalText.toLowerCase() === 'coolmax').checkState, 'NEED_INFO')
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page.getByRole('button', { name: '12', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '批量生成' }).click()
  // The batch covers the entire worksheet, even when the user starts on page two.
  await expect(page.getByRole('button', { name: '刷新' })).toBeEnabled({ timeout: 600000 })
  const candidates = (await lines()).filter(r => r.generatedText)
  assert(candidates.some(r => r.rowNo === 31))
  await page.getByRole('button', { name: '校验文案' }).click()
  await expect(page.getByRole('button', { name: '刷新' })).toBeEnabled({ timeout: 600000 })
  const approved = (await lines()).find(r => r.checkState === 'PASS')
  assert(approved, '需要模型返回至少一条通过核验的文案才能验证填报')
  const receiptUrl = url + '/rows/' + approved.id + '/receipt'
  const payload = { data: { text: approved.generatedText } }
  assert.equal((await page.request.post(receiptUrl, payload)).status(), 403)
  await page.reload()
  const checkbox = page.getByLabel('选择第 ' + approved.rowNo + ' 行', { exact: true })
  for (let n = 0; n < Math.floor((approved.rowNo - 2) / 10); n++) {
    await page.getByRole('button', { name: '下一页' }).click()
  }
  await checkbox.check()
  await page.getByLabel('授权人', { exact: true }).fill('课程审核员')
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '人工授权（1）' }).click()
  await page.getByRole('button', { name: '自动填报（1）' }).click()
  await expect(page.getByText('提交成功 1', { exact: true })).toBeVisible({ timeout: 90000 })
  const sent = (await lines()).find(r => r.id === approved.id)
  assert(sent.receiptId)
  const duplicate = await page.request.post(receiptUrl, payload)
  assert.equal(duplicate.status(), 200)
  assert.equal((await duplicate.json()).data.receiptId, sent.receiptId)
  assert.deepEqual(errors, [])
  console.log('30 行导入、跨页生成校验、授权、真实浏览器填报与重复回执检查通过')
} finally {
  await browser.close()
}
