<script setup>
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { calls, callDetail, exportCalls } from '../../api/ai.js'
const props = defineProps({run:Object})
const page = ref(1)
const list = ref({records:[]})
const detail = ref(null)
const fields = {endpoint:'调用入口',requestBody:'请求 / 输入',contextJson:'检索上下文',responseBody:'响应 / 输出',branchNote:'分支',failureReason:'失败原因'}
async function load(n) {
  detail.value = null
  list.value = {records:[]}
  if (!props.run) return
  try {
    list.value = await calls(props.run.runId,{page:n,pageSize:20})
    page.value = n
  } catch (e) { ElMessage.error(e.message) }
}
watch(() => props.run, () => load(1), {immediate:true})
async function open(id) {
  try { detail.value = detail.value?.callId === id ? null : await callDetail(props.run.runId,id) }
  catch (e) { ElMessage.error(e.message) }
}
async function download() {
  try { await exportCalls(props.run.runId) }
  catch (e) { ElMessage.error(e.message) }
}
</script>
<template>
  <div class="row">
    <button :disabled="!run" @click="load(1)">刷新</button>
    <button :disabled="!list.total" @click="download">导出日志</button>
  </div>
  <p v-if="!list.records.length">暂无调用记录</p>
  <article v-for="c in list.records" :key="c.callId">
    <button class="link" @click="open(c.callId)">#{{ c.callId }} {{ c.agentName }} · {{ c.callKind }} · {{ c.targetName }}</button>
    <p>{{ c.createdAt }} · {{ c.durationMs }} ms · {{ c.state }}</p>
    <section v-if="detail?.callId===c.callId">任务 #{{ c.runId }}
      <template v-for="(label,key) in fields" :key="key">
        <div v-if="detail[key]"><strong>{{ label }}</strong><pre>{{ detail[key] }}</pre></div>
      </template>
      <RouterLink v-if="c.state==='FAILED'" :to="{path:'/workbench',query:{...$route.query,step:$route.query.step || run.currentStep}}">返回工作台重试</RouterLink>
    </section>
  </article>
  <div class="row" v-if="list.total>20">
    <button :disabled="page===1" @click="load(page-1)">上一页</button>{{ page }}
    <button :disabled="page*20>=list.total" @click="load(page+1)">下一页</button>
  </div>
</template>
<style scoped>
article {padding:14px 0;border-bottom:1px solid #ddd}
pre {white-space:pre-wrap;overflow-wrap:anywhere;max-height:320px;overflow:auto}
</style>
