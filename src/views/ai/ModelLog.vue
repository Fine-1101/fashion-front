<script setup>
defineProps({ run: Object })
</script>

<template>
  <span class="tag">待接入</span>
  <p>接入后可按任务查看脱敏请求、检索上下文、响应、耗时与失败原因。</p>
  <button disabled>导出日志</button>
</template>
