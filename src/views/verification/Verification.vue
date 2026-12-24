<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { callDetail } from '../../api/ai.js'
import { versions } from '../../api/requirement.js'
import * as api from '../../api/verification.js'
import ActionForm from './ActionForm.vue'
const props = defineProps({ run: Object, title: { type: String, default: '验证评估' } })
const route = useRoute()
const tab = ref(0)
const selectedMetric = ref(null)
const call = ref(null)
const versionList = ref([])
const versionId = ref('')
const status = ref(null)
const feedback = ref([])
const sampleList = ref([])
const metrics = ref([])
const impact = ref(null)
const round = ref(1)
const busy = ref(false)
const error = ref('')
const message = ref('')
const caseId = ref('')
const feedbackId = ref('')
const resultId = ref('')
let sequence = 0
const caseFields = [
  ['code', '测试编号'], ['preconditionText', '前置条件', '', true],
  ['inputText', '测试输入'], ['steps', '执行步骤'], ['expected', '预期结果'],
  ['requirementId', '同版本需求记录 ID'], ['acceptanceCode', '验收编号'], ['criterion', '验收标准'],
]
const resultFields = [['methodName', '验证方法（例如角色评审、原型测试）'], ['actual', '实际观察结果'], ['outcome', '判定 PASS 或 FAIL'], ['evidencePath', '证据文件或记录位置']]
const feedbackFields = [['rawFeedback', '原始反馈'], ['facts', '观察事实', '', true], ['hypothesis', '待验证假设', '', true], ['changeNote', '变更建议与影响'], ['requirementIds', '原版本需求记录 ID，多个用英文逗号分隔']]
const decisionFields = [['reviewer', '审核人'], ['approved', '批准填 yes，退回填 no'], ['newVersionId', '已有新批准版本 ID（可稍后关联）', '', true]]
const linkFields = [['newVersionId', 'B 新批准版本 ID']]
const sampleFields = [['sampleNo', '样本编号'], ['question', '问题'], ['referenceAnswer', '人工参照（仅用于评估）'], ['userFeedback', '使用者反馈', '', true]]
const reviewFields = [['supported', '有有效出处的结论数'], ['checked', '核查结论数'], ['correct', '正确项数'], ['assessed', '评估项数'], ['reviewer', '评估人'], ['userFeedback', '使用者反馈'], ['errors', '错误案例', '', true], ['causes', '原因分析', '', true], ['improvement', '改进措施', '', true], ['limitations', '实验局限', '', true]]

async function refresh() {
  const current = sequence
  if (!versionId.value) { status.value = null; feedback.value = []; return }
  const id = versionId.value
  const [s, f] = await Promise.all([api.verification(id), api.feedbackList(id)])
  if (current === sequence && id === versionId.value) {
    status.value = s; feedback.value = f
    const requested = String(route.query.caseId || '')
    if (s.cases.some(c => String(c.caseId) === requested)) caseId.value = requested
  }
}
async function refreshSamples() {
  const current = sequence
  if (!props.run?.runId) return
  const [s, m] = await Promise.all([api.samples(props.run.runId), api.evaluationMetrics(props.run.runId, round.value)])
  if (current === sequence) { sampleList.value = s; metrics.value = m }
}
async function action(work) {
  if (busy.value) return
  busy.value = true; error.value = ''; message.value = ''
  const current = sequence
  try { await work(); if (current === sequence) message.value = '操作已保存' }
  catch (e) { if (current === sequence) error.value = e.message }
  finally { busy.value = false }
}
watch(() => props.run?.runId, async id => {
  const current = ++sequence
  versionId.value = ''; versionList.value = []; status.value = null; feedback.value = []
  sampleList.value = []; metrics.value = []; impact.value = null; error.value = ''; message.value = ''
  selectedMetric.value = null; call.value = null; caseId.value = ''; feedbackId.value = ''; resultId.value = ''
  round.value = 1
  if (!id) return
  try { const data = await versions(id); if (current === sequence) {
      versionList.value = data
      const requested = String(route.query.versionId || '')
      if (data.some(v => String(v.versionId) === requested)) versionId.value = requested
    } }
  catch (e) { if (current === sequence) error.value = e.message }
}, { immediate: true })
watch(round, () => { metrics.value = []; selectedMetric.value = null })
watch(versionId, () => { sequence++; impact.value = null; caseId.value = ''; feedbackId.value = ''; action(refresh) })
function addCase(data) {
  const { requirementId, acceptanceCode, criterion, ...fields } = data
  return action(async () => {
    await api.createCase(versionId.value, { ...fields, mappings: requirementId.split(',').map(id => ({ requirementId: id.trim(), acceptanceCode, criterion })) })
    await refresh()
  })
}
function addFeedback(data) {
  return action(async () => {
    await api.createFeedback(versionId.value, { ...data, requirementIds: data.requirementIds.split(',').map(s => s.trim()) })
    await refresh()
  })
}
function decide(data) {
  return action(async () => {
    if (!['yes', 'no'].includes(data.approved)) throw new Error('批准请填 yes 或 no')
    await api.decideFeedback(feedbackId.value, { reviewer: data.reviewer, approved: data.approved === 'yes', newVersionId: data.newVersionId || null })
    await refresh()
  })
}
function review(data) {
  return action(async () => {
    for (const key of ['supported', 'checked', 'correct', 'assessed']) {
      if (!/^\d+$/.test(data[key])) throw new Error('统计计数必须为非负整数')
      data[key] = Number(data[key])
    }
    await api.reviewResult(resultId.value, data); await refreshSamples()
  })
}

function quality(row) {
  if (!row) return {}
  try {
    const value = JSON.parse(row.qualityJson)
    return typeof value === 'string' ? JSON.parse(value) : value
  } catch { return {} }
}
function comparison(sample, strategy) {
  return sample.results.find(r => r.strategy === strategy && r.roundNo === round.value)
}
const metricRows = computed(() => {
  const ids = selectedMetric.value?.includedResultIds || []
  return sampleList.value.flatMap(s => s.results.map(r => ({ ...r, sampleNo: s.sample.sampleNo })))
    .filter(r => ids.includes(r.id))
})
async function inspectFeedback() {
  const current = sequence
  const id = feedbackId.value
  await action(async () => {
    const data = await api.feedbackImpact(id)
    if (current === sequence) impact.value = data
  })
}
async function inspectCall(id) {
  const runId = props.run?.runId
  const current = sequence
  await action(async () => {
    const data = await callDetail(runId, id)
    if (current === sequence) call.value = data
  })
}
</script>

<template>
  <div>
    <h1>{{ title }}</h1>
    <section class="card box">
      <p v-if="!run?.runId">请先打开已登记任务。</p>
      <div class="row wrap">
        <label>需求版本 <select v-model="versionId" :disabled="busy"><option value="">请选择</option><option v-for="v in versionList" :key="v.versionId" :value="String(v.versionId)">{{ v.versionNo }}（{{ v.state }}）</option></select></label>
        <button v-for="(name, i) in ['验证记录', '反馈与回归', '同样本对照']" :key="i" :disabled="busy" @click="tab = i">{{ name }}</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p><p v-if="message" role="status">{{ message }}</p>
      <template v-if="tab === 0 && versionId">
        <h2>登记测试用例</h2><p>同一用例可用英文逗号关联多个需求记录 ID，分别保留验收映射。</p>
        <ActionForm :key="'case-' + versionId" :fields="caseFields" :busy="busy" label="保存测试用例" @submit="addCase" />
        <h2>追加执行记录</h2>
        <label for="verification-case">测试用例</label><select id="verification-case" v-model="caseId"><option v-for="c in status?.cases || []" :key="c.caseId" :value="String(c.caseId)">{{ c.code }}（{{ c.caseId }}）</option></select>
        <ActionForm :key="'result-' + versionId + '-' + caseId" :fields="resultFields" :busy="busy || !caseId" label="登记实测" @submit="data => action(async () => { await api.recordResult(versionId, caseId, data); await refresh() })" />
        <p>已记录验证方法 {{ status?.methodCount || 0 }} 种，{{ status?.complete ? '最新执行均通过' : '验证尚未完成' }}</p>
        <p>来源与测试追踪覆盖率 {{ status?.tracedRequirements ?? 0 }}/{{ status?.confirmedRequirements ?? 0 }}（{{ status?.traceCoverage ?? '不适用' }}）</p>
        <p>待处理用例 {{ status?.unresolved?.join('、') || '—' }}</p>
        <article v-for="c in status?.cases || []" :key="c.caseId">
          <h3>{{ c.code }}（{{ c.caseId }}）</h3><p>输入 {{ c.inputText }}，预期 {{ c.expected }}</p>
          <p v-for="m in c.mappings" :key="m.requirementId + m.acceptanceCode">需求 {{ m.requirementId }}，{{ m.acceptanceCode }}，{{ m.criterion }}</p>
          <p v-for="r in (status?.results || []).filter(r => r.caseId === c.caseId)" :key="r.resultId">{{ r.methodName }} / {{ r.outcome }} / {{ r.actual }} / 证据 {{ r.evidencePath }}</p>
        </article>
      </template>
      <template v-if="tab === 1 && versionId">
        <h2>提交反馈</h2><ActionForm :key="'feedback-' + versionId" :fields="feedbackFields" :busy="busy" label="提交人工审核" @submit="addFeedback" />
        <label for="feedback-record">反馈记录</label><select id="feedback-record" v-model="feedbackId"><option v-for="f in feedback" :key="f.id" :value="String(f.id)">{{ f.id }}（{{ f.state }}）{{ f.rawFeedback }}</option></select>
        <h2>批准或退回变更</h2><p>先由人工批准本次变更，再由 B 建立并批准新版本。关联该版本后，可重新生成文档并登记回归实测。</p>
        <ActionForm :key="'decision-' + feedbackId" :fields="decisionFields" :busy="busy || !feedbackId" label="保存审核决定" @submit="decide" />
        <ActionForm :key="'link-' + feedbackId" :fields="linkFields" :busy="busy || !feedbackId" label="关联新批准版本" @submit="data => action(async () => { await api.associateFeedbackVersion(feedbackId, data.newVersionId); await refresh() })" />
        <button :disabled="busy || !feedbackId" @click="inspectFeedback">查询变更影响与回归</button>
        <button :disabled="busy || !feedbackId" @click="action(async () => { await api.regenerateFeedback(feedbackId, ['ANALYSIS_REPORT', 'PRD', 'SRS', 'REQUIREMENTS', 'TEST_CASES', 'TRACE_MATRIX', 'CHANGE_LOG']) })">重新生成新版本文档</button>
        <template v-if="impact"><p>事实 {{ impact.feedback.facts }}</p><p>假设 {{ impact.feedback.hypothesis }}</p><p>原版本 {{ impact.feedback.versionId }} → 新版本 {{ impact.feedback.newVersionId || '待批准' }}</p>
          <RouterLink v-if="impact.feedback.newVersionId" :to="{ path: '/documents', query: { runId: run?.runId, versionId: impact.feedback.newVersionId } }">查看新版本文档</RouterLink>
          <p v-for="d in impact.differences" :key="d">{{ d }}</p>
          <table v-if="impact.comparison?.length"><thead><tr><th>需求</th><th>旧版本</th><th>新版本</th></tr></thead><tbody>
            <tr v-for="change in impact.comparison" :key="change.code"><th>{{ change.code }}</th>
              <td><template v-if="change.before"><p>{{ change.before.description }}</p><p>约束 {{ change.before.constraintsText }}</p><p>验收 {{ change.before.acceptance }}</p><p>版本 {{ change.before.versionId }}，记录 {{ change.before.requirementId }}</p></template><span v-else>新增需求</span></td>
              <td><template v-if="change.after"><p>{{ change.after.description }}</p><p>约束 {{ change.after.constraintsText }}</p><p>验收 {{ change.after.acceptance }}</p><p>版本 {{ change.after.versionId }}，记录 {{ change.after.requirementId }}</p></template><span v-else>已移除</span></td>
            </tr>
          </tbody></table>
          <p v-for="r in impact.affected" :key="r.requirementId">{{ r.code }}，文档 {{ r.sections.map(s => s.docType).join('、') }}，测试 {{ r.tests.map(t => t.caseId).join('、') }}</p>
          <p>回归 {{ impact.regression?.complete ? '通过' : '待执行或仍有问题' }}</p>
        </template>
      </template>
      <template v-if="tab === 2">
        <h2>登记对照样本</h2><ActionForm :key="'sample-' + run?.runId" :fields="sampleFields" :busy="busy || !run?.runId" label="保存样本" @submit="data => action(async () => { await api.createSample(run.runId, data); await refreshSamples() })" />
        <label>轮次 <input v-model.number="round" type="number" min="1" :disabled="busy"></label>
        <button :disabled="busy || !run?.runId" @click="action(refreshSamples)">刷新样本与统计</button>
        <article v-for="s in sampleList" :key="s.sample.id"><h3>{{ s.sample.sampleNo }}（{{ s.sample.id }}）</h3><p>{{ s.sample.question }}</p><p>人工参照 {{ s.sample.referenceAnswer }}</p>
          <button v-for="strategy in ['DIRECT', 'RAG']" :key="strategy" :disabled="busy" @click="action(async () => { await api.executeSample(s.sample.id, strategy, round); await refreshSamples() })">运行 {{ strategy }}</button>
          <table>
            <thead><tr><th>项目</th><th>DIRECT</th><th>RAG</th></tr></thead>
            <tbody>
              <tr><th>原始回答</th><td v-for="strategy in ['DIRECT', 'RAG']" :key="strategy">{{ quality(comparison(s, strategy)).rawResponse || '尚未执行' }}</td></tr>
              <tr><th>证据</th><td v-for="strategy in ['DIRECT', 'RAG']" :key="strategy"><p v-for="e in quality(comparison(s, strategy)).evidence || []" :key="e.chunkId">{{ e.code }} / {{ e.locator }} / {{ e.cleanedText }}</p></td></tr>
              <tr><th>调用与耗时</th><td v-for="strategy in ['DIRECT', 'RAG']" :key="strategy"><template v-if="comparison(s, strategy)"><button @click="inspectCall(comparison(s, strategy).callId)">调用 {{ comparison(s, strategy).callId }}</button> {{ comparison(s, strategy).elapsedMs }} ms，结果 ID {{ comparison(s, strategy).id }}</template></td></tr>
              <tr><th>人工评估</th><td v-for="strategy in ['DIRECT', 'RAG']" :key="strategy">{{ quality(comparison(s, strategy)).reviewed ? '已评估' : '待评估' }} {{ quality(comparison(s, strategy)).userFeedback }}</td></tr>
              <tr><th>失败原因与改进</th><td v-for="strategy in ['DIRECT', 'RAG']" :key="strategy">{{ quality(comparison(s, strategy)).errors }} {{ quality(comparison(s, strategy)).causes }} {{ quality(comparison(s, strategy)).improvement }} {{ quality(comparison(s, strategy)).limitations }}</td></tr>
            </tbody>
          </table>
          <details><summary>全部轮次原始记录</summary><pre v-for="r in s.results" :key="r.id">{{ r }}</pre></details>
        </article>
        <h2>人工评估与错误分析</h2><label>结果记录 ID <input v-model="resultId"></label>
        <ActionForm :key="'review-' + resultId" :fields="reviewFields" :busy="busy || !resultId" label="保存评估" @submit="review" />
        <p v-for="m in metrics" :key="m.strategy"><button @click="selectedMetric = m">查看 {{ m.strategy }} 计算记录</button> {{ m.strategy }}，配对样本 {{ m.pairedSamples }}，已评估 {{ m.reviewedResults }}，证据支持 {{ m.supported }}/{{ m.checked }}（{{ m.evidenceSupportRate ?? '不适用' }}），正确 {{ m.correct }}/{{ m.assessed }}，平均耗时 {{ m.elapsedMs ?? '不适用' }} ms</p>
        <div v-if="selectedMetric"><p>平均耗时使用总耗时 {{ selectedMetric.totalElapsedMs }} ms ÷ 配对样本 {{ selectedMetric.pairedSamples }}。证据支持与正确率使用以下已评估记录的原始分子分母求和。</p><pre v-for="row in metricRows" :key="row.id">{{ row.sampleNo }}，结果 {{ row.id }}，耗时 {{ row.elapsedMs }} ms，{{ quality(row) }}</pre></div>
        <details v-if="call" open><summary>调用详情</summary><pre>{{ call }}</pre></details>
        <p>修改提示或资料后请使用新轮次复测，保留原始结果。统计只纳入同轮次两种策略均有结果的样本。</p>
      </template>
    </section>
  </div>
</template>
<style scoped>
select, input { padding: 8px; max-width: 100%; }
article { border-top: 1px solid #ddd; margin-top: 16px; padding-top: 12px; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; }
[role="alert"] { color: #a12020; }
</style>
