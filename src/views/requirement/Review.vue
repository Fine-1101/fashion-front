<script setup>
import { Workflow } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <section class="card box">
    <div class="row"><h2>审核与发布</h2><span class="tag">待接入</span></div>
    <p>核对修订差异，批准后锁定版本。</p>
    <div class="row"><button disabled>审核与发布</button></div>
    <table><thead><tr><th>版本</th><th>审核人</th><th>修订差异</th><th>状态</th></tr></thead></table>
    <div class="empty"><Workflow />步骤执行接口待接入</div>
  </section>
</template>
