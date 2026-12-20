import http from './index.js'

export const trace = (id, params) => http.get(`/versions/${id}/trace`, { params })
