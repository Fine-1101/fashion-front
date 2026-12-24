<script setup>
import { ref, watch } from 'vue'
import { versions } from '../../api/requirement.js'
import * as api from '../../api/verification.js'
import ActionForm from './ActionForm.vue'
const props = defineProps({ run: Object, title: { type: String, default: '验证评估' } })
const tab = ref(0)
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
const sampleId = ref('')
const resultId = ref('')
let sequence = 0
const caseFields = [
  ['code', '测试编号'], ['preconditionText', '前置条件', '', true],
  ['inputText', '测试输入'], ['steps', '执行步骤'], ['expected', '预期结果'],
  ['requirementId', '同版本需求记录 ID'], ['acceptanceCode', '验收编号'], ['criterion', '验收标准'],
]
const resultFields = [['methodName', '验证方法（例如角色评审、原型测试）'], ['actual', '实际观察结果'], ['outcome', '判定 PASS 或 FAIL'], ['evidencePath', '证据文件或记录位置']]
const feedbackFields = [['rawFeedback', '原始反馈'], ['facts', '观察事实'], ['hypothesis', '待验证假设', '', true], ['changeNote', '变更建议与影响'], ['requirementIds', '原版本需求记录 ID，多个用英文逗号分隔']]
const decisionFields = [['reviewer', '审核人'], ['approved', '批准填 yes，退回填 no'], ['newVersionId', 'B 已批准的新版本 ID（批准时必填）', '', true]]
const sampleFields = [['sampleNo', '样本编号'], ['question', '问题'], ['referenceAnswer', '人工参照（仅用于评估）'], ['userFeedback', '使用者反馈', '', true]]
const reviewFields = [['supported', '有有效出处的结论数'], ['checked', '核查结论数'], ['correct', '正确项数'], ['assessed', '评估项数'], ['reviewer', '评估人'], ['userFeedback', '使用者反馈'], ['errors', '错误案例', '', true], ['causes', '原因分析', '', true], ['improvement', '改进措施', '', true], ['limitations', '实验局限', '', true]]

async function refresh() {
  const current = sequence
  if (!versionId.value) { status.value = null; feedback.value = []; return }
  const id = versionId.value
  const [s, f] = await Promise.all([api.verification(id), api.feedbackList(id)])
  if (current === sequence && id === versionId.value) { status.value = s; feedback.value = f }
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
  if (!id) return
  try { const data = await versions(id); if (current === sequence) versionList.value = data }
  catch (e) { if (current === sequence) error.value = e.message }
}, { immediate: true })
watch(versionId, () => { sequence++; impact.value = null; action(refresh) })
function addCase(data) {
  const { requirementId, acceptanceCode, criterion, ...fields } = data
  return action(async () => {
    await api.createCase(versionId.value, { ...fields, mappings: [{ requirementId, acceptanceCode, criterion }] })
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
        <h2>登记测试用例</h2>
        <ActionForm :fields="caseFields" :busy="busy" label="保存测试用例" @submit="addCase" />
        <h2>追加执行记录</h2>
        <label>测试用例 <select v-model="caseId"><option v-for="c in status?.cases || []" :key="c.caseId" :value="String(c.caseId)">{{ c.code }}（{{ c.caseId }}）</option></select></label>
        <ActionForm :fields="resultFields" :busy="busy || !caseId" label="登记实测" @submit="data => action(async () => { await api.recordResult(versionId, caseId, data); await refresh() })" />
        <p>已记录验证方法 {{ status?.methodCount || 0 }} 种，{{ status?.complete ? '最新执行均通过' : '验证尚未完成' }}</p>
        <p>待处理用例 {{ status?.unresolved?.join('、') || '—' }}</p>
        <article v-for="c in status?.cases || []" :key="c.caseId">
          <h3>{{ c.code }}（{{ c.caseId }}）</h3><p>输入 {{ c.inputText }}，预期 {{ c.expected }}</p>
          <p v-for="m in c.mappings" :key="m.requirementId + m.acceptanceCode">需求 {{ m.requirementId }}，{{ m.acceptanceCode }}，{{ m.criterion }}</p>
          <p v-for="r in (status?.results || []).filter(r => r.caseId === c.caseId)" :key="r.resultId">{{ r.methodName }} / {{ r.outcome }} / {{ r.actual }} / 证据 {{ r.evidencePath }}</p>
        </article>
      </template>
      <template v-if="tab === 1 && versionId">
        <h2>提交反馈</h2><ActionForm :fields="feedbackFields" :busy="busy" label="提交人工审核" @submit="addFeedback" />
        <label>反馈记录 <select v-model="feedbackId"><option v-for="f in feedback" :key="f.id" :value="String(f.id)">{{ f.id }}（{{ f.state }}）{{ f.rawFeedback }}</option></select></label>
        <h2>批准或退回变更</h2><p>新版本由 B 模块建立并批准。此处关联新版本后，可重新生成文档并登记回归实测。</p>
        <ActionForm :fields="decisionFields" :busy="busy || !feedbackId" label="保存审核决定" @submit="decide" />
        <button :disabled="busy || !feedbackId" @click="action(async () => { impact = await api.feedbackImpact(feedbackId) })">查询变更影响与回归</button>
        <button :disabled="busy || !feedbackId" @click="action(async () => { await api.regenerateFeedback(feedbackId, ['ANALYSIS_REPORT', 'PRD', 'SRS', 'REQUIREMENTS', 'TEST_CASES', 'TRACE_MATRIX', 'CHANGE_LOG']) })">重新生成新版本文档</button>
        <template v-if="impact"><p>事实 {{ impact.feedback.facts }}</p><p>假设 {{ impact.feedback.hypothesis }}</p><p>原版本 {{ impact.feedback.versionId }} → 新版本 {{ impact.feedback.newVersionId || '待批准' }}</p>
          <p v-for="d in impact.differences" :key="d">{{ d }}</p>
          <p v-for="r in impact.affected" :key="r.requirementId">{{ r.code }}，文档 {{ r.sections.map(s => s.docType).join('、') }}，测试 {{ r.tests.map(t => t.caseId).join('、') }}</p>
          <p>回归 {{ impact.regression?.complete ? '通过' : '待执行或仍有问题' }}</p>
        </template>
      </template>
      <template v-if="tab === 2">
        <h2>登记对照样本</h2><ActionForm :fields="sampleFields" :busy="busy || !run?.runId" label="保存样本" @submit="data => action(async () => { await api.createSample(run.runId, data); await refreshSamples() })" />
        <label>轮次 <input v-model.number="round" type="number" min="1"></label>
        <button :disabled="busy || !run?.runId" @click="action(refreshSamples)">刷新样本与统计</button>
        <article v-for="s in sampleList" :key="s.sample.id"><h3>{{ s.sample.sampleNo }}（{{ s.sample.id }}）</h3><p>{{ s.sample.question }}</p><p>人工参照 {{ s.sample.referenceAnswer }}</p>
          <button v-for="strategy in ['DIRECT', 'RAG']" :key="strategy" :disabled="busy" @click="action(async () => { await api.executeSample(s.sample.id, strategy, round); await refreshSamples() })">运行 {{ strategy }}</button>
          <div v-for="r in s.results" :key="r.id"><p>结果 {{ r.id }}，{{ r.strategy }}，轮次 {{ r.roundNo }}，callId {{ r.callId }}，耗时 {{ r.elapsedMs }} ms</p><pre>{{ r.qualityJson }}</pre></div>
        </article>
        <h2>人工评估与错误分析</h2><label>结果记录 ID <input v-model="resultId"></label>
        <ActionForm :fields="reviewFields" :busy="busy || !resultId" label="保存评估" @submit="review" />
        <p v-for="m in metrics" :key="m.strategy">{{ m.strategy }}，配对样本 {{ m.pairedSamples }}，已评估 {{ m.reviewedResults }}，证据支持 {{ m.supported }}/{{ m.checked }}（{{ m.evidenceSupportRate ?? '不适用' }}），正确 {{ m.correct }}/{{ m.assessed }}，平均耗时 {{ m.elapsedMs ?? '不适用' }} ms</p>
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
