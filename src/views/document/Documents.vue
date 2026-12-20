<script setup>
defineProps({ run: Object })
const documents = ['需求分析报告','产品需求文档 PRD','软件需求规格说明书 SRS','需求表','测试用例','追踪矩阵','变更记录']
</script>

<template>
  <div>
    <div class="row title"><h1>成果中心</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>选择已批准版本，预览和下载同一版需求生成的文档。</p>
      <div class="row wrap">
        <button disabled>选择版本</button>
        <button disabled>一键批量生成</button>
      </div>
      <div class="scroll">
        <table><thead><tr><th>成果名称</th><th>版本</th><th>操作</th></tr></thead>
          <tbody><tr v-for="d in documents" :key="d"><td>{{ d }}</td><td>—</td>
            <td><button disabled v-for="a in ['生成','预览','下载']" :key="a">{{ a }}</button></td></tr></tbody>
        </table>
      </div>
    </section>
  </div>
</template>
