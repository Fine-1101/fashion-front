import http from './index.js'

export const calls = (id, params) => http.get(`/runs/${id}/calls`, { params })
export const callDetail = (id, callId) => http.get(`/runs/${id}/calls/${callId}`)
