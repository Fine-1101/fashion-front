import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5183 } })
await server.listen()
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  let generated = false
  let downloadFail = false
  let fail = false
  await page.context().route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (!path.startsWith('/api/')) return route.continue()
    const ok = data => route.fulfill({ json: { code: 200, message: 'ok', data } })
    if (/\/runs\/\d+$/.test(path)) return ok({ runId: path.split('/').at(-1), state: 'RUNNING' })
    if (path.endsWith('/versions')) return ok([
      { versionId: '12', versionNo: 'v1', state: 'APPROVED', approvedBy: '审核员' },
      { versionId: '13', versionNo: 'v2', state: 'DRAFT' },
    ])
    if (/\/versions\/\d+\/documents$/.test(path) && route.request().method() === 'GET') return ok([])
    if (path === '/api/versions/12/documents') {
      if (fail) return route.fulfill({ status: 409, json: { message: '版本尚未批准' } })
      expect(route.request().postDataJSON()).toEqual({ types: ['ANALYSIS_REPORT'] })
      generated = true
      return ok([{ documentId: '7', versionId: '12', docType: 'ANALYSIS_REPORT', previewUrl: '/api/documents/7/preview',
        downloadUrl: '/api/documents/7/download' }])
    }
    if (path.endsWith('/preview')) return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: 'v1 原文' })
    if (path.endsWith('/download') && downloadFail) return route.fulfill({
      status: 404, json: { message: '成果文件不存在' },
    })
    if (path.endsWith('/download')) return route.fulfill({
      headers: {
        'Content-Disposition': 'attachment; filename="analysis-7.docx"',
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
      body: 'download fixture',
    })
    throw new Error('Unexpected API ' + path)
  })
  await page.goto(server.resolvedUrls.local[0] + 'documents?runId=1')
  const select = page.getByLabel('需求版本')
  const generate = page.getByRole('button', { name: '生成需求分析报告', exact: true })
  await select.selectOption('13')
  await expect(generate).toBeDisabled()
  await select.selectOption('12')
  await generate.click()
  await expect(page.getByRole('button', { name: '下载', exact: true })).toBeVisible()
  expect(generated).toBe(true)
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('link', { name: '预览', exact: true }).click()
  const popup = await popupPromise
  await expect(popup.locator('body')).toContainText('v1 原文')
  await popup.close()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载', exact: true }).click()
  expect((await downloadPromise).suggestedFilename()).toBe('analysis-7.docx')
  downloadFail = true
  await page.getByRole('button', { name: '下载', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('成果文件不存在')
  downloadFail = false
  await select.selectOption('13')
  await expect(page.getByRole('link', { name: '预览', exact: true })).toHaveCount(0)
  await select.selectOption('12')
  fail = true
  await generate.click()
  await expect(page.getByRole('alert')).toHaveText('版本尚未批准')
  await page.goto(server.resolvedUrls.local[0] + 'documents?runId=2')
  await expect(select).toHaveValue('')
  await expect(select.locator('option')).toHaveCount(3)
  await expect(page.getByRole('button', { name: '下载', exact: true })).toHaveCount(0)
  expect(errors).toEqual([])
  console.log('D02 browser checks passed using test-only API fixtures')
} finally {
  await browser.close()
  await server.close()
}
