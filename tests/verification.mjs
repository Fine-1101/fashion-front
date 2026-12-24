import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5184 } })
await server.listen()
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  let hasCase = false
  let hasResult = false
  await page.context().route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (!path.startsWith('/api/')) return route.continue()
    const ok = data => route.fulfill({ json: { code: 200, message: 'ok', data } })
    if (/\/runs\/\d+$/.test(path)) return ok({ runId: '1' })
    if (path.endsWith('/versions')) return ok([{ versionId: '12', versionNo: 'v1', state: 'APPROVED' }])
    if (path.endsWith('/trace')) {
      expect(new URL(route.request().url()).searchParams.get('caseId')).toBe('9')
      return ok([{ versionId: '12', requirementId: '101', code: 'FR-01',
        sources: [{ chunkId: '55', quoteText: '保留原始行', locator: 'C02-01' }],
        sections: [], tests: [{ caseId: '9', acceptanceCode: 'AC-1', criterion: '30行',
          results: [{ resultId: '8', methodName: '原型测试', outcome: 'PASS', actual: '30行', evidencePath: 'log/8' }] }] }])
    }
    if (path.endsWith('/verification')) return ok({ cases: hasCase ? [{ caseId: '9', code: 'TC-1', inputText: '30行', expected: '30行', mappings: [] }] : [],
      results: hasResult ? [{ resultId: '8', caseId: '9', methodName: '原型测试', actual: '30行', outcome: 'PASS', evidencePath: 'log/8' }] : [],
      methodCount: hasResult ? 1 : 0, complete: false, unresolved: [] })
    if (path.endsWith('/cases')) { hasCase = true; return ok({ caseId: '9' }) }
    if (path.endsWith('/results')) { hasResult = true; return ok({ resultId: '8' }) }
    if (path.endsWith('/feedback')) return ok([])
    if (path.endsWith('/evaluation')) return ok([{
      sample: { id: '1', sampleNo: 'Q-1', question: '颜色图规则', referenceAnswer: '排除主图' },
      results: [
        { id: '10', sampleId: '1', strategy: 'DIRECT', roundNo: 1, callId: '91', elapsedMs: 100,
          qualityJson: JSON.stringify({ rawResponse: '直接回答示例', evidence: [], reviewed: false }) },
        { id: '11', sampleId: '1', strategy: 'RAG', roundNo: 1, callId: '92', elapsedMs: 150,
          qualityJson: JSON.stringify({ rawResponse: '证据回答示例', evidence: [{ chunkId: '55',
            code: 'C04', locator: 'C04-04', cleanedText: '排除主图' }], reviewed: true,
            supported: 1, checked: 1, correct: 1, assessed: 1, userFeedback: '可以追溯' }) },
      ],
    }])
    if (path.endsWith('/metrics')) return ok(['DIRECT', 'RAG'].map((strategy, index) => ({
      strategy, pairedSamples: 1, reviewedResults: index, elapsedMs: index ? 150 : 100,
      supported: index, checked: index, evidenceSupportRate: index ? 1 : null,
      correct: index, assessed: index, accuracy: index ? 1 : null,
      totalElapsedMs: index ? 150 : 100, includedResultIds: [index ? '11' : '10'],
    })))
    if (path.endsWith('/calls/92')) return ok({ callId: '92', requestBody: '真实请求', responseBody: '证据回答示例' })
    throw new Error('Unexpected API ' + path)
  })
  await page.goto(server.resolvedUrls.local[0] + 'trace?runId=1')
  await page.getByLabel('需求版本').selectOption('12')
  await page.getByLabel('查询入口').selectOption('caseId')
  await page.getByLabel('记录 ID').fill('9')
  await page.getByRole('button', { name: '查询关联' }).click()
  await expect(page.getByText('保留原始行', { exact: false })).toBeVisible()
  await expect(page.getByText('缺文档映射')).toBeVisible()
  await page.goto(server.resolvedUrls.local[0] + 'verification?runId=1')
  await page.getByLabel('需求版本').selectOption('12')
  for (const [label, value] of Object.entries({ 测试编号: 'TC-1', 测试输入: '30行', 执行步骤: '导入',
    预期结果: '30行', '同版本需求记录 ID': '101', 验收编号: 'AC-1', 验收标准: '30行不丢失' })) {
    await page.getByLabel(label, { exact: true }).fill(value)
  }
  await page.getByRole('button', { name: '保存测试用例', exact: true }).click()
  await page.getByLabel('测试用例', { exact: true }).selectOption('9')
  for (const [label, value] of Object.entries({ '验证方法（例如角色评审、原型测试）': '原型测试',
    实际观察结果: '30行', '判定 PASS 或 FAIL': 'PASS', 证据文件或记录位置: 'log/8' })) {
    await page.getByLabel(label, { exact: true }).fill(value)
  }
  await page.getByRole('button', { name: '登记实测', exact: true }).click()
  await expect(page.getByText('原型测试 / PASS / 30行 / 证据 log/8')).toBeVisible()
  await page.getByRole('button', { name: '反馈与回归', exact: true }).click()
  await expect(page.getByLabel('观察事实', { exact: true })).toBeVisible()
  await expect(page.getByLabel('待验证假设', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '同样本对照', exact: true }).click()
  await expect(page.getByLabel('人工参照（仅用于评估）', { exact: true })).toBeVisible()
  await expect(page.getByLabel('轮次', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '刷新样本与统计', exact: true }).click()
  await expect(page.getByRole('cell', { name: '直接回答示例', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '证据回答示例', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '查看 RAG 计算记录', exact: true }).click()
  await expect(page.getByText('平均耗时使用总耗时 150 ms', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: '调用 92', exact: true }).click()
  await expect(page.getByText('真实请求', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
  console.log('Verification browser checks passed using test-only fixtures')
} finally {
  await browser.close()
  await server.close()
}
