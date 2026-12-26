import http from './index.js'

const batches = run => `/runs/${run}/copywriting/batches`
const batch = (run, id) => `${batches(run)}/${id}`
const row = (run, id, line) => `${batch(run, id)}/rows/${line}`

export const listBatches = run => http.get(batches(run))
export const listRows = (run, id) => http.get(batch(run, id) + '/rows')
export function importWorkbook(run, file, source) {
  const data = new FormData()
  data.append('file', file)
  data.append('source', source)
  return http.post(batches(run), data)
}
export const exportUrl = (run, id) => '/api' + batch(run, id) + '/export'
export const supplement = (run, id, line, facts, source) => http.post(row(run, id, line) + '/supplement', { facts, source })
export const generateRow = (run, id, line) => http.post(row(run, id, line) + '/generate')
export const reviseRow = (run, id, line, previous) => http.post(row(run, id, line) + '/revise', { previous })
export const checkRow = (run, id, line) => http.post(row(run, id, line) + '/check')
export const editRow = (run, id, line, text, previous) => http.put(row(run, id, line), { text, previous })
export const authorize = (run, id, reviewer, selection) => http.post(batch(run, id) + '/authorize', { reviewer, selection })
export const submitBatch = (run, id, retry) => http.post(batch(run, id) + '/submit', null, { params: { retry } })
export const submitForm = (run, id, line, text) => http.post(row(run, id, line) + '/receipt', { text })
