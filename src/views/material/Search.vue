<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>检索证据</h2><span class="tag">待接入</span></div>
    <p>输入问题，核对回答引用的原文。</p>
    <div class="row"><input disabled placeholder="输入需要查证的问题"><button disabled>检索证据</button></div>
    <table><thead><tr><th>命中片段</th><th>来源位置</th><th>模型回答</th><th>引用</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
