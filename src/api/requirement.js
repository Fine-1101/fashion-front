import http from './index.js'

export const versions = id => http.get(`/runs/${id}/versions`)
export const requirements = (id, params) => http.get(`/versions/${id}/requirements`, { params })
