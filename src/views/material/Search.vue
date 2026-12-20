<script setup>
import { computed, inject, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { detail } from '../../api/material.js'
const props = defineProps({ run:Object })
const {question,submit,busy,progress} = inject('workbench')
const result = computed(() => progress.value?.result?.hits ? progress.value.result : null)
const source = ref(null)
async function search() {
  source.value = null
  await submit('W03')
}
async function open(id) {
  const hit = result.value.hits.find(h => h.chunkId===id)
  try { source.value = await detail(props.run.runId,hit.materialId) }
  catch (e) { ElMessage.error(e.message) }
}
</script>
<template>
  <section class="card box">
    <h2>检索证据</h2>
    <form class="row" @submit.prevent="search">
      <input v-model.trim="question" required placeholder="输入问题，补充资料后可继续检索">
      <button class="primary" :disabled="busy || !run || !question">{{ busy?'检索中…':'检索' }}</button>
    </form>
    <div v-if="result" class="columns">
      <article><h3>命中片段</h3>
        <p v-for="h in result.hits" :key="h.chunkId">
          <button class="link" @click="open(h.chunkId)">[{{ h.chunkId }}] {{ h.code }} · {{ h.revision }} · {{ h.locator }}</button>
          {{ h.cleanedText }}（{{ h.score.toFixed(3) }}）
        </p>
      </article>
      <article><h3>{{ result.citations.length?'回答与引用':'等待补充' }}</h3>
        <p>{{ result.answer }}</p>
        <button v-for="id in result.citations" :key="id" @click="open(id)">[{{ id }}] 查看原文</button>
        <template v-if="!result.citations.length">
          <RouterLink :to="{query:{...$route.query,step:'W01'}}">补充资料</RouterLink> ·
          <RouterLink :to="{query:{...$route.query,step:'W02'}}">更新索引</RouterLink>
        </template>
      </article>
    </div>
    <article v-if="source"><h3>{{ source.title }} · {{ source.sourceRef }}</h3><pre>{{ source.rawText }}</pre></article>
  </section>
</template>
<style scoped>
input {flex:1}
pre,p {white-space:pre-wrap;overflow-wrap:anywhere}
</style>
