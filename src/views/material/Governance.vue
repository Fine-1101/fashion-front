<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>治理与建库</h2><span class="tag">待接入</span></div>
    <p>选择已登记的资料，查看清洗、去重、脱敏和索引结果。</p>
    <div class="row"><button disabled>治理与建库</button></div>
    <table><thead><tr><th>原始文本</th><th>治理后文本</th><th>片段编号</th><th>索引状态</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
