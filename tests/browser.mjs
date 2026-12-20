import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: {host:'127.0.0.1',port:5178} })
await server.listen()
const browser = await chromium.launch({ channel:'msedge', headless:true })
try {
  const page = await browser.newPage({viewport:{width:1366,height:900}})
  page.on('pageerror', console.error)
  await page.goto(server.resolvedUrls.local[0])
  const click = name => page.getByRole('button',{name,exact:true}).click({timeout:7000})
  await click('新建任务')
  await expect(page.getByLabel('资料编号')).toBeEnabled()
  for(const [name,value] of Object.entries({
    资料编号:'E07',来源版本:'v1',资料标题:'颜色图规则',来源类别:'业务规则',
    来源位置:'作业2',来源日期:'2026-12-20',责任人:'审核员',使用权限:'课程',资料原文:'颜色图不得与主图重复'
  })) await page.getByLabel(name,{exact:true}).fill(value)
  await click('登记资料')
  await expect(page.getByText('颜色图规则',{exact:true})).toBeVisible()
  await page.reload()
  await click('颜色图规则')
  await expect(page.getByText('颜色图不得与主图重复')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  await page.mouse.click(500,90)
  expect(await page.locator('.workspace > header').evaluate(el=>el.getBoundingClientRect().top)).toBe(0)
  await page.screenshot({path:'test-results/desktop.png'})
  for (const name of ['治理与建库','检索证据','抽取与建模','分析与澄清','排序与规划','审核与发布','验证与反馈']) {
    await page.getByRole('link',{name}).click()
    await expect(page.getByRole('heading',{name})).toBeVisible()
  }
  for(const name of ['文案填报','图片处理','成果中心','双向追踪','验证评估','分析工作台']) {
    await page.getByRole('link',{name}).click()
    await expect(page.getByRole('heading',{name})).toBeVisible()
  }
  await page.getByRole('link',{name:'验证评估'}).click()
  await click('同样本对照')
  await expect(page.getByText('DIRECT',{exact:true})).toBeVisible()
  await page.getByRole('link',{name:'双向追踪'}).click()
  await click('来源片段')
  await expect(page.getByPlaceholder('选择来源片段')).toBeVisible()
  await page.getByRole('link',{name:'成果中心'}).click()
  await expect(page.locator('tbody tr')).toHaveCount(7)
  await page.getByRole('link',{name:'分析工作台'}).click()
  await click('模型通信')
  await expect(page.getByText('导出日志')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:390,height:844})
  await page.getByRole('link',{name:'验证与反馈'}).click()
  await expect(page.locator('.steps .active')).toBeInViewport()
  await click('打开导航')
  await page.getByRole('link',{name:'图片处理'}).click()
  await expect(page.getByRole('heading',{name:'图片处理'})).toBeVisible()
  await expect(page.locator('.categories .tag')).toHaveCount(7)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  await page.goto(server.resolvedUrls.local[0]+'test-form')
  await expect(page.getByRole('heading',{name:'商品文案测试页'})).toBeVisible()
  console.log('Browser checks passed')
} finally {
  await browser.close()
  await server.close()
}
