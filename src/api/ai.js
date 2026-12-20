import http from './index.js'

export const calls = (id, params) => http.get(`/runs/${id}/calls`, { params })
export const callDetail = (id, callId) => http.get(`/runs/${id}/calls/${callId}`)
export async function exportCalls(id) {
  const response = await fetch('/api/runs/' + id + '/calls/export')
  if (!response.ok || !response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw new Error('日志导出失败')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await response.blob())
  link.download = 'calls-' + id + '.jsonl'
  link.click()
  URL.revokeObjectURL(link.href)
}
