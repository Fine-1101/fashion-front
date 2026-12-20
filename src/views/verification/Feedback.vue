<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>验证与反馈</h2><span class="tag">待接入</span></div>
    <p>对照验收条件，查看测试结果与反馈。</p>
    <div class="row"><button disabled>验证与反馈</button></div>
    <table><thead><tr><th>测试编号</th><th>预期结果</th><th>实际结果</th><th>变更影响</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
