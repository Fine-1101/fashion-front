<script setup>
import { computed, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { Play } from 'lucide-vue-next'
import Materials from './material/Materials.vue'
import Governance from './material/Governance.vue'
import Search from './material/Search.vue'
import Extraction from './requirement/Extraction.vue'
import Clarification from './requirement/Clarification.vue'
import Planning from './requirement/Planning.vue'
import Review from './requirement/Review.vue'
import Feedback from './verification/Feedback.vue'
defineProps({ run: Object })
const route = useRoute()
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
  <div class="row title"><h1>分析工作台</h1><div class="spacer"></div><button disabled><Play />一键运行 · 待接入</button></div>
  <div class="steps card">
    <RouterLink v-for="([name], i) in steps" :key="name" :class="{active:i === index}"
      :aria-current="i === index ? 'step' : undefined" :to="{query:{...route.query, step:code(i)}}">
      <b>0{{ i+1 }}</b>{{ name }}
    </RouterLink>
  </div>
  <Materials v-show="index === 0" :key="route.query.runId" :run="run" />
  <component v-if="index" :is="step[1]" :key="route.query.runId" :run="run" />
</template>
