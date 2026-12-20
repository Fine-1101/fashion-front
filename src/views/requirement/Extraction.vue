<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>抽取与建模</h2><span class="tag">待接入</span></div>
    <p>从证据中识别角色、功能、业务约束与质量要求。</p>
    <div class="row"><button disabled>抽取与建模</button></div>
    <table><thead><tr><th>编号</th><th>原话</th><th>模型解释</th><th>确认状态</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
