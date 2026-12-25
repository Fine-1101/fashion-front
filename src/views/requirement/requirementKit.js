// B 模块（W04–W07）四个页面共用的读取与展示工具。不修改共享文件，仅在本模块内复用。
import { inject } from 'vue'

export const kindText = { FUNCTIONAL: '功能需求', NON_FUNCTIONAL: '非功能需求', BUSINESS_RULE: '业务规则', OTHER: '其他' }
export const issueTypeText = {
  DUPLICATE: '重复', AMBIGUITY: '歧义', OMISSION: '遗漏', CONFLICT: '冲突', DEPENDENCY: '依赖', RISK: '风险',
}
export const issueStateText = { OPEN: '待处理', RESOLVED: '已处理' }
export const reviewStateText = { PENDING: '待确认', CONFIRMED: '已确认', RETURNED: '已退回' }
export const versionStateText = { DRAFT: '草稿', PENDING_REVIEW: '待审核', RETURNED: '已退回', APPROVED: '已批准' }
export const decisionText = { EDIT: '修改', APPROVE: '批准', SUBMIT: '提交审核', RETURN: '退回' }

/** 把接口返回的 ID 统一转成字符串，避免与路由参数比较时类型不一致（docs/05：HTTP 主键为十进制字符串）。 */
export function str(value) {
  return value === null || value === undefined ? '' : String(value)
}

/** 日期时间显示为 yyyy-MM-dd HH:mm:ss（接口已为北京时间）。 */
export function timeText(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 19)
}

/** 需求视图对应的类型说明或质量属性摘要。 */
export function qualityText(qualityJson) {
  if (!qualityJson) return ''
  const q = qualityJson
  return [q.attribute, q.condition, q.metric, q.threshold, q.testMethod].filter(Boolean).join(' / ')
}

/** 工作台提供的上下文（可选）：调用后由 A 的 WorkflowService 推进八步并在需要时暂停。 */
export function useWorkbench() {
  return inject('workbench', null)
}

/** 证据（RequirementView.sources）的简短文本：原话 + 片段出处。 */
export function sourceText(sources) {
  if (!sources || !sources.length) return '（无来源）'
  return sources.map(s => `「${s.quoteText || ''}」${s.locator ? '（' + s.locator + '）' : ''}`).join('；')
}

export default { kindText, issueTypeText, issueStateText, reviewStateText, versionStateText, decisionText, str, timeText, qualityText, sourceText, useWorkbench }
