<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>分析与澄清</h2><span class="tag">待接入</span></div>
    <p>检查重复、歧义、遗漏、冲突、依赖和风险。</p>
    <div class="row"><button disabled>分析与澄清</button></div>
    <table><thead><tr><th>问题类型</th><th>证据</th><th>影响范围</th><th>人工答复</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
