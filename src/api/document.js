import http from './index.js'

export const generateDocuments = (id, types) => http.post(`/versions/${id}/documents`, { types })

export const listDocuments = id => http.get('/versions/' + id + '/documents')
