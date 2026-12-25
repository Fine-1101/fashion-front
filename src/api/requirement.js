import http from './index.js'

// B 模块（W04–W07、D01）请求。共享接口路径见 docs/05；其余为需求模块内部接口。
export const versions = id => http.get(`/runs/${id}/versions`)
export const requirements = (id, params) => http.get(`/versions/${id}/requirements`, { params })
export const versionDetail = (runId, versionId) => http.get(`/runs/${runId}/versions/${versionId}`)
export const versionSummary = id => http.get(`/versions/${id}/summary`)

// W04–W06 单步（与工作台单步同一实现；versionId 可空，沿用草稿）
export const runStep = (runId, step, body) => http.post(`/runs/${runId}/version-steps/${step}`, body || {})

// W05 澄清
export const replyIssue = (issueId, body) => http.post(`/issues/${issueId}/reply`, body)
export const evaluateIssue = (issueId, reply) => http.post(`/issues/${issueId}/evaluate`, { reply })

// W06 范围备注
export const updateScope = (versionId, scopeNote) => http.patch(`/versions/${versionId}/scope`, { scopeNote })

// W07 审核、单条修订与发布
export const reviewVersion = (versionId, body) => http.post(`/versions/${versionId}/review`, body)
export const editRequirement = (versionId, requirementId, body) =>
  http.post(`/versions/${versionId}/requirements/${requirementId}/review`, body)
export const addRequirement = (versionId, body) => http.post(`/versions/${versionId}/requirements`, body)
export const newVersion = (versionId, body) => http.post(`/versions/${versionId}/new`, body)
export const discardVersion = (runId, versionId) => http.delete(`/runs/${runId}/versions/${versionId}`)
