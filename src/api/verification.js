import http from './index.js'

export const trace = (id, params) => http.get('/versions/' + id + '/trace', { params })
export const verification = id => http.get('/versions/' + id + '/verification')
export const createCase = (id, data) => http.post('/versions/' + id + '/cases', data)
export const recordResult = (id, caseId, data) => http.post('/versions/' + id + '/cases/' + caseId + '/results', data)
export const feedbackList = id => http.get('/versions/' + id + '/feedback')
export const createFeedback = (id, data) => http.post('/versions/' + id + '/feedback', data)
export const decideFeedback = (id, data) => http.post('/feedback/' + id + '/decision', data)
export const feedbackImpact = id => http.get('/feedback/' + id + '/impact')
export const regenerateFeedback = (id, types) => http.post('/feedback/' + id + '/documents', { types })
export const samples = id => http.get('/runs/' + id + '/evaluation')
export const createSample = (id, data) => http.post('/runs/' + id + '/evaluation', data)
export const executeSample = (id, strategy, roundNo) => http.post('/evaluation/samples/' + id + '/execute', { strategy, roundNo })
export const reviewResult = (id, data) => http.post('/evaluation/results/' + id + '/review', data)
export const evaluationMetrics = (id, roundNo) => http.get('/runs/' + id + '/evaluation/metrics', { params: { roundNo } })

export const associateFeedbackVersion = (id, newVersionId) => http.post('/feedback/' + id + '/version', { newVersionId })
