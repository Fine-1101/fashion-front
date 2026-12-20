import http from './index.js'

export const createRun = () => http.post('/runs', {})
export const getRun = id => http.get('/runs/' + id)

export const runStep = (id, step, input) => http.post(`/runs/${id}/steps/${step}`, input)
export const execute = (id, input) => http.post(`/runs/${id}/execute`, input)
