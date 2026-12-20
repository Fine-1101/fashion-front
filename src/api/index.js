import axios from 'axios'

const http = axios.create({ baseURL: '/api' })
http.interceptors.response.use(
  response => response.data.data,
  error => Promise.reject(new Error(error.response?.data?.message || '无法连接后端，请确认服务和数据库已启动。')),
)

export default http
