<script setup>
import { computed, ref, watch } from 'vue'
import { versions } from '../../api/requirement.js'
import { generateDocuments } from '../../api/document.js'

const props = defineProps({ run: Object })
const list = ref([])
const selectedId = ref('')
const loading = ref(false)
const generating = ref(false)
const error = ref('')
const exports = ref({})
let request = 0
const selected = computed(() => list.value.find(v => String(v.versionId) === selectedId.value))
const report = computed(() => exports.value[selectedId.value])
const otherDocuments = ['产品需求文档 PRD', '软件需求规格说明书 SRS', '需求表', '测试用例', '追踪矩阵', '变更记录']

async function load() {
  const current = ++request
  list.value = []
  selectedId.value = ''
  exports.value = {}
  error.value = ''
  loading.value = false
  if (!props.run?.runId) return
  loading.value = true
  try {
    const result = await versions(props.run.runId)
    if (current === request) list.value = result
  } catch (e) {
    if (current === request) error.value = e.message
  } finally {
    if (current === request) loading.value = false
  }
}

async function generate() {
  const id = selectedId.value
  const current = request
  if (generating.value || selected.value?.state !== 'APPROVED') return
  generating.value = true
  error.value = ''
  try {
    const result = await generateDocuments(id, ['ANALYSIS_REPORT'])
    if (current === request) exports.value[id] = result[0]
  } catch (e) {
    if (current === request) error.value = e.message
  } finally {
    generating.value = false
  }
}
watch(() => props.run?.runId, load, { immediate: true })
</script>

<template>
  <div>
    <div class="row title"><h1>成果中心</h1></div>
    <section class="card box">
      <p v-if="!run?.runId">请先打开一个已登记的任务。</p>
      <div class="row wrap">
        <label for="document-version">需求版本</label>
        <select id="document-version" v-model="selectedId" :disabled="loading || generating">
          <option value="">请选择版本</option>
          <option v-for="v in list" :key="v.versionId" :value="String(v.versionId)">
            {{ v.versionNo }}（{{ v.state }}）
          </option>
        </select>
        <button :disabled="loading || generating || !run?.runId" @click="load">
          {{ loading ? '加载中…' : '刷新版本' }}
        </button>
      </div>
      <p v-if="selected">审核人 {{ selected.approvedBy || '—' }}，批准时间 {{ selected.approvedAt || '—' }}</p>
      <p v-if="selected?.scopeNote">{{ selected.scopeNote }}</p>
      <p v-if="selected && selected.state !== 'APPROVED'">请在审核与发布页面批准该版本后生成。</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <table>
        <thead><tr><th>成果名称</th><th>版本</th><th>操作</th></tr></thead>
        <tbody>
          <tr>
            <td>需求分析报告</td><td>{{ selected?.versionNo || '—' }}</td>
            <td class="row wrap">
              <button :disabled="selected?.state !== 'APPROVED' || generating" @click="generate">
                {{ generating ? '生成中…' : '生成报告' }}
              </button>
              <template v-if="report">
                <a :href="report.previewUrl" target="_blank" rel="noopener">预览</a>
                <a :href="report.downloadUrl">下载 Word</a>
              </template>
            </td>
          </tr>
          <tr v-for="name in otherDocuments" :key="name">
            <td>{{ name }}</td><td>—</td><td><button disabled>待接入</button></td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
select { padding: 8px; max-width: 100%; }
td a { margin-right: 12px; }
[role="alert"] { color: #a12020; }
</style>
