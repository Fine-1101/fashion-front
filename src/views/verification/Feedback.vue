<script setup>
import Verification from './Verification.vue'
defineProps({ run: Object })
</script>
<template><Verification :run="run" title="验证与反馈" /></template>
