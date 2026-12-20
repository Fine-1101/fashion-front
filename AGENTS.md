# 前端开发约定

|成员|模块标识|后端包|前端 views 子目录|前端 api 文件名（.js）|负责范围|
|---|---|---|---|---|---|
|A|ai|ai、material、workflow|ai、material|ai、material、workflow|W01–03、AI01–03、八步调度|
|B|requirement|requirement|requirement|requirement|W04–07、D01|
|C|copywriting|copywriting|copywriting|copywriting|C01–04|
|D|image|image|image|image|P01–10|
|E|document|document、verification|document、verification|document、verification|D02–06、W08、V01–03|

A 维护公共入口，负责合入确实需要的共享变更。B–E 直接编辑已注册的页面及自己模块的请求文件。对外 DTO 和 Service 签名变更由提供方协调所有调用方，先更新 docs/05 再合入实现。仅实现当前任务。测试按模块新增文件，避免同时修改同一个测试类或用例。不得用模拟成功代替真实流程。

A 维护 App.vue、views/Workbench.vue、router、main.js、共用样式、api/index.js、依赖清单和锁文件。新组件与局部样式放在各自 views 子目录，优先 scoped。沿用现有路由、run 参数和查询字段，主键使用字符串。Axios 实例从 api/index.js 默认导入，路径不重复添加 /api。未接入操作保持禁用。完成后运行 npm run build，检查对应菜单和实际交互。
