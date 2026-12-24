import http from './index.js'

export const generateDocuments = (id, types) => http.post(`/versions/${id}/documents`, { types })

export const listDocuments = id => http.get('/versions/' + id + '/documents')

export async function downloadDocument(id) {
  const response = await fetch('/api/documents/' + id + '/download')
  const type = response.headers.get('content-type') || ''
  if (!response.ok || !type.includes('application/vnd.openxmlformats-officedocument')) {
    let message = '文档下载失败'
    if (type.includes('json')) {
      const error = await response.json()
      message = error.message || message
    }
    throw new Error(message)
  }
  const disposition = response.headers.get('content-disposition') || ''
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] || ('document-' + id)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
