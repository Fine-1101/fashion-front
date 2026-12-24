<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { versions } from '../../api/requirement.js'
import { generateDocuments, listDocuments, downloadDocument } from '../../api/document.js'

const props = defineProps({ run: Object })
const route = useRoute()
const downloading = ref(false)
const list = ref([])
const selectedId = ref('')
const loading = ref(false)
const generating = ref(false)
const error = ref('')
const exports = ref({})
let request = 0
const selected = computed(() => list.value.find(v => String(v.versionId) === selectedId.value))
const report = computed(() => exports.value[selectedId.value])
const documentTypes = [
  ['ANALYSIS_REPORT', '需求分析报告'], ['PRD', '产品需求文档 PRD'], ['SRS', '软件需求规格说明书 SRS'],
  ['REQUIREMENTS', '需求表'], ['TEST_CASES', '测试用例'], ['TRACE_MATRIX', '追踪矩阵'], ['CHANGE_LOG', '变更记录'],
]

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
    if (current === request) {
      list.value = result
      const requested = String(route.query.versionId || '')
      if (result.some(v => String(v.versionId) === requested)) selectedId.value = requested
    }
  } catch (e) {
    if (current === request) error.value = e.message
  } finally {
    if (current === request) loading.value = false
  }
}

async function download(documentId) {
  downloading.value = true
  const current = request
  try { await downloadDocument(documentId) }
  catch (e) { if (current === request) error.value = e.message }
  finally { downloading.value = false }
}

async function generate(types = ['ANALYSIS_REPORT']) {
  const id = selectedId.value
  const current = request
  if (generating.value || selected.value?.state !== 'APPROVED') return
  generating.value = true
  error.value = ''
  try {
    const result = await generateDocuments(id, types)
    if (current === request) exports.value[id] = { ...exports.value[id], ...Object.fromEntries(result.map(r => [r.docType, r])) }
  } catch (e) {
    if (current === request) error.value = e.message
  } finally {
    generating.value = false
  }
}
watch(selectedId, async id => {
  if (!id) return
  const current = request
  try {
    const saved = await listDocuments(id)
    if (current === request && id === selectedId.value) {
      exports.value[id] = { ...Object.fromEntries(saved.map(r => [r.docType, r])), ...exports.value[id] }
    }
  } catch (e) {
    if (current === request && id === selectedId.value) error.value = e.message
  }
})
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
      <button :disabled="selected?.state !== 'APPROVED' || generating" @click="generate(documentTypes.map(d => d[0]))">一键批量生成</button>
      <p v-if="selected">审核人 {{ selected.approvedBy || '—' }}，批准时间 {{ selected.approvedAt || '—' }}</p>
      <p v-if="selected?.scopeNote">{{ selected.scopeNote }}</p>
      <p v-if="selected && selected.state !== 'APPROVED'">请先批准该版本。<RouterLink :to="{ path: '/workbench', query: { runId: run?.runId, versionId: selectedId, step: 'W07' } }">去审核</RouterLink></p>
      <p v-if="error" role="alert">{{ error }}</p>
      <table>
        <thead><tr><th>成果名称</th><th>版本</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="[type, name] in documentTypes" :key="type">
            <td>{{ name }}</td><td>{{ selected?.versionNo || '—' }}</td>
            <td class="row wrap">
              <button :disabled="selected?.state !== 'APPROVED' || generating" @click="generate([type])">{{ generating ? '生成中…' : '生成' + name }}</button>
              <template v-if="report?.[type]">
                <a :href="report[type].previewUrl" target="_blank" rel="noopener">预览</a>
                <button :disabled="downloading" @click="download(report[type].documentId)">下载</button>
              </template>
            </td>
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
