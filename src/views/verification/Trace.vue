<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { versions } from '../../api/requirement.js'
import { trace } from '../../api/verification.js'
const props = defineProps({ run: Object })
const route = useRoute()
const router = useRouter()
const versionList = ref([])
const versionId = ref('')
const kind = ref(['requirementId', 'caseId', 'chunkId'].find(k => route.query[k]) || 'requirementId')
const id = ref(String(route.query[kind.value] || ''))
const rows = ref([])
const error = ref('')
const busy = ref(false)
let sequence = 0
watch(() => props.run?.runId, async runId => {
  const current = ++sequence
  versionId.value = ''; rows.value = []; versionList.value = []; error.value = ''
  if (!runId) return
  try { const data = await versions(runId); if (current === sequence) {
      versionList.value = data
      const requested = String(route.query.versionId || '')
      if (data.some(v => String(v.versionId) === requested)) versionId.value = requested
    } }
  catch (e) { if (current === sequence) error.value = e.message }
}, { immediate: true })
watch([versionId, kind, id], () => { sequence++; rows.value = [] })
async function search() {
  if (!versionId.value || !/^\d+$/.test(id.value)) { error.value = '请选择版本并输入记录 ID'; return }
  await router.replace({ query: { runId: props.run?.runId, versionId: versionId.value, [kind.value]: id.value } })
  const current = ++sequence
  busy.value = true; error.value = ''
  try { const data = await trace(versionId.value, { [kind.value]: id.value }); if (current === sequence) rows.value = data }
  catch (e) { if (current === sequence) error.value = e.message }
  finally { busy.value = false }
}
</script>
<template>
  <div>
    <h1>双向追踪</h1>
    <section class="card box">
      <div class="row wrap">
        <label>需求版本 <select v-model="versionId"><option value="">请选择</option><option v-for="v in versionList" :key="v.versionId" :value="String(v.versionId)">{{ v.versionNo }}</option></select></label>
        <label>查询入口 <select v-model="kind"><option value="requirementId">需求</option><option value="caseId">测试用例</option><option value="chunkId">来源片段</option></select></label>
        <label>记录 ID <input v-model="id" inputmode="numeric"></label>
        <button :disabled="busy" @click="search">查询关联</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="!rows.length">暂无关联记录</p>
      <article v-for="r in rows" :key="r.requirementId">
        <h2>{{ r.code }}（版本 {{ r.versionId }}，记录 {{ r.requirementId }}）</h2>
        <h3>来源原文</h3>
        <p v-if="!r.sources.length">缺来源</p>
        <blockquote v-for="s in r.sources" :key="s.chunkId">{{ s.quoteText }} — {{ s.locator }}（片段 {{ s.chunkId }}）</blockquote>
        <h3>文档章节</h3>
        <p v-if="!r.sections.length">缺文档映射</p>
        <p v-for="s in r.sections" :key="s.documentId + s.sectionRef"><a :href="'/api/documents/' + s.documentId + '/preview#' + encodeURIComponent(s.sectionRef)" target="_blank" rel="noopener">{{ s.docType }} {{ s.sectionRef }}</a></p>
        <h3>验收与实测</h3>
        <p v-if="!r.tests.length">缺测试</p>
        <div v-for="t in r.tests" :key="t.caseId + t.acceptanceCode">
          <p><RouterLink :to="{ path: '/verification', query: { runId: run?.runId, versionId: r.versionId, caseId: t.caseId } }">测试 {{ t.caseId }}</RouterLink>，{{ t.acceptanceCode }}，{{ t.criterion }}</p>
          <p v-if="!t.results.length">尚未执行</p>
          <p v-for="result in t.results" :key="result.resultId">{{ result.methodName }}，{{ result.outcome }}，{{ result.actual }}，证据 {{ result.evidencePath }}</p>
        </div>
      </article>
    </section>
  </div>
</template>
<style scoped>
select, input { padding: 8px; max-width: 100%; }
article { border-top: 1px solid #ddd; padding-top: 12px; margin-top: 18px; }
[role="alert"] { color: #a12020; }
</style>
