import http from './index.js'

const path = id => '/runs/' + id + '/materials'
export const register = (id, body) => http.post(path(id), body)
export const materials = (id, page) => http.get(path(id), { params: { page, pageSize: 20 } })
export const detail = (id, materialId) => http.get(path(id) + '/' + materialId)
export const upload = (id, body) => http.post(path(id) + '/files', body)
export const withdraw = (id, materialId) => http.post(path(id) + '/' + materialId + '/withdraw')
