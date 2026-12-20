<script setup>
import { computed, watch, nextTick, ref, provide } from 'vue'
import { execute, getRun, runStep } from '../api/workflow.js'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { Play } from 'lucide-vue-next'
import Materials from './material/Materials.vue'
import Governance from './material/Governance.vue'
import Search from './material/Search.vue'
import Extraction from './requirement/Extraction.vue'
import Clarification from './requirement/Clarification.vue'
import Planning from './requirement/Planning.vue'
import Review from './requirement/Review.vue'
import Feedback from './verification/Feedback.vue'
const props = defineProps({ run: Object })
const router = useRouter()
const route = useRoute()
const progress = ref(null)
const busy = ref(false)
const checked = ref([])
const question = ref('')
const states = { READY:'待运行', RUNNING:'运行中', WAITING_CONFIRMATION:'等待确认', FAILED:'执行失败', COMPLETED:'已完成' }
const storageKey = () => 'workflow-' + route.query.runId
watch(() => props.run, run => {
  const saved = JSON.parse(sessionStorage.getItem(storageKey()) || '{}')
  checked.value = saved.materialIds || []
  question.value = saved.question || ''
  progress.value = run && { ...run, reason:run.currentStep === saved.step && run.state === saved.state ? saved.reason : '' }
  if (run && !route.query.step) router.replace({query:{...route.query,step:run.currentStep}})
}, {immediate:true})

async function submit(step) {
  const id = props.run.runId
  const input = {materialIds:checked.value, question:question.value, versionId:route.query.versionId}
  const current = progress.value.currentStep
  if (!step && ['W01','W02'].includes(current) && !checked.value.length) {
    ElMessage.warning('请先选择要处理的资料')
    return
  }
  busy.value = true
  let next
  try {
    next = step ? await runStep(id,step,input) : await execute(id,input)
  } catch (error) {
    ElMessage.error(error.message)
    next = { ...await getRun(id), reason:error.message }
  } finally {
    busy.value = false
  }
  if (route.query.runId !== id) return
  progress.value = next
  sessionStorage.setItem(storageKey(),JSON.stringify({
    materialIds:input.materialIds,question:input.question,step:next.currentStep,state:next.state,reason:next.reason
  }))
  const query = {...route.query}
  if (next.versionId) query.versionId = next.versionId
  if (!step) query.step = next.currentStep
  await router.replace({query})
  return next.result
}
provide('workbench',{checked,question,submit,busy,progress})
const steps = [
  ['导入资料', Materials],
  ['治理与建库', Governance],
  ['检索证据', Search],
  ['抽取与建模', Extraction],
  ['分析与澄清', Clarification],
  ['排序与规划', Planning],
  ['审核与发布', Review],
  ['验证与反馈', Feedback],
]
const code = i => 'W0' + (i + 1)
const index = computed(() => Math.max(0, steps.findIndex((_,i) => code(i) === (route.query.step || 'W01'))))
const step = computed(() => steps[index.value])
watch(index, async () => {
  await nextTick()
  const active = document.querySelector('.steps .active')
  if (active) active.parentElement.scrollLeft = active.offsetLeft - active.parentElement.offsetLeft - 16
}, { immediate:true })
</script>

<template>
  <div class="row title"><h1>分析工作台</h1><div class="spacer"></div><button class="primary" :disabled="!progress || busy || ['COMPLETED','RUNNING'].includes(progress.state)" @click="submit()">
    <Play />{{ busy ? '运行中…' : progress?.state==='FAILED' ? '重试当前步骤' : progress?.state==='WAITING_CONFIRMATION' ? '继续运行' : '一键运行' }}
  </button></div>
  <section v-if="progress" class="card box" aria-live="polite">
    <div class="row">
      <strong>{{ progress.currentStep }} · {{ steps[Number(progress.currentStep.slice(1))-1][0] }}</strong>
      <span class="tag">{{ busy ? '运行中' : states[progress.state] }}</span>
      <span v-if="route.query.versionId">版本 #{{ route.query.versionId }}</span>
      <button v-if="progress.currentStep!==code(index)" @click="router.push({query:{...route.query,step:progress.currentStep}})">查看当前步骤</button>
    </div>
    <p v-if="!busy && progress.reason">{{ progress.reason }}</p>
    <input v-if="index<2 && progress.currentStep<='W03'" v-model.trim="question" placeholder="一键运行的检索问题（可在 W03 补充）">
  </section>
  <div class="steps card">
    <RouterLink v-for="([name], i) in steps" :key="name" :class="{active:i === index}"
      :aria-current="i === index ? 'step' : undefined" :to="{query:{...route.query, step:code(i)}}">
      <b>0{{ i+1 }}</b>{{ name }}
    </RouterLink>
  </div>
  <Materials v-show="index === 0" :key="route.query.runId" :run="progress" />
  <component v-if="index" :is="step[1]" :key="route.query.runId" :run="progress" />
</template>
