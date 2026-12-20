import http from './index.js'

export const generateDocuments = (id, types) => http.post(`/versions/${id}/documents`, { types })
