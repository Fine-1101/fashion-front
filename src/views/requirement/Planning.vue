<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>排序与规划</h2><span class="tag">待接入</span></div>
    <p>根据资源、风险和依赖安排首版范围。</p>
    <div class="row"><button disabled>排序与规划</button></div>
    <table><thead><tr><th>需求</th><th>优先级</th><th>计划版本</th><th>取舍依据</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
