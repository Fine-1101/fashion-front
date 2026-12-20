# 服装电商需求分析 · 前端

Vue 3、Vite、JavaScript、Vue Router、Element Plus、Axios。使用 Node.js 24 验证。

## 本地运行

1. 按相邻目录 fashion-ecommerce-analytics 的 README 配置 MySQL 并启动 Spring Boot。
2. 在本目录执行 npm ci，再运行 npm run dev，打开终端显示的地址。
3. 默认代理 /api 到 http://localhost:8080。若需修改，在启动 Vite 之前设置 PowerShell 环境变量，例如 $env:API_TARGET='http://localhost:8081'。
4. 点击新建任务，填写来源、版本和中文原文，登记后从清单打开详情。保存含 runId 的地址可回查任务。新建任务或离开工作台前先登记，未提交内容不持久化。

## 范围

已接入任务创建、查询，文本资料登记、分页和详情。登记后为待解析。工作台其余步骤、文件上传、一键运行、通信日志、业务样例、成果与验证、独立测试表单均为待接入页面。未接入的操作禁用。

src/api/index.js 统一处理请求，src/router 管理路由，App.vue 提供菜单、任务栏与抽屉，src/views 为页面，src/components 为资料录入与回查。业务页已按模块独立拆分。查看 AGENTS.md 确认目录归属。

## 验证

npm run build 生成 dist，npm run preview 本地预览。静态部署需将非 API 的页面路由回退至 index.html，并反代 /api 到后端。

在已启动的测试后端和独立测试库上执行 node tests/browser.mjs。该脚本使用本机 Edge 和 5178 端口，会新建任务并写入一条测试资料，在 test-results 下保存截图。不要指向正式数据库。
