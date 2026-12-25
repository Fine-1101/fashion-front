<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Check, Inbox, ScanSearch, Sparkles } from 'lucide-vue-next'
import { useRequirementFlow } from './useRequirementFlow.js'
import { useVersions } from './useVersions.js'
import VersionBar from './VersionBar.vue'
import { evaluateIssue, replyIssue } from '../../api/requirement.js'
import { issueTypeText, issueStateText, str } from './requirementKit.js'

const props = defineProps({ run: Object })
const flow = useRequirementFlow(props)
const versions = useVersions(() => flow.runId.value)
const filter = ref('ALL')
const selectedId = ref('')
const draft = reactive({ reply: '', state: 'RESOLVE', requirementIds: [] })
const saving = ref(false)

const issues = computed(() => flow.version.value?.issues || [])
const filtered = computed(() => filter.value === 'ALL' ? issues.value : issues.value.filter(i => i.issueType === filter.value))
const selected = computed(() => issues.value.find(i => str(i.issueId) === selectedId.value) || null)
const requirements = computed(() => flow.version.value?.requirements || [])
const editable = computed(() => ['DRAFT', 'RETURNED'].includes(flow.version.value?.state || ''))
const types = ['ALL', 'DUPLICATE', 'AMBIGUITY', 'OMISSION', 'CONFLICT', 'DEPENDENCY', 'RISK']

function pick(issue) {
  selectedId.value = str(issue.issueId)
  draft.reply = ''
  draft.state = 'RESOLVE'
  draft.requirementIds = [...(issue.requirementIds || [])]
}
async function analyze() {
  const data = await flow.execute('W05')
  if (data) await versions.load()
}
async function save() {
  if (!selected.value) return
  if (!draft.reply.trim()) { ElMessage.warning('请填写人工答复'); return }
  saving.value = true
  try {
    await replyIssue(selected.value.issueId, {
      reply: draft.reply, state: draft.state,
      requirementIds: draft.requirementIds,
    })
    ElMessage.success(draft.state === 'RESOLVE' ? '已保存答复并标记为已处理' : '已保存答复并重新打开')
    draft.reply = ''
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
async function evaluate() {
  if (!selected.value) return
  if (!draft.reply.trim()) { ElMessage.warning('请填写人工答复后再让智能体评估'); return }
  saving.value = true
  try {
    await evaluateIssue(selected.value.issueId, draft.reply)
    ElMessage.success('澄清智能体已给出处理判断')
    draft.reply = ''
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
</script>

<template>
  <section class="card box">
    <div class="row">
      <h2>分析与澄清</h2><span class="tag">W05</span>
      <div class="spacer"></div>
      <button class="primary" :disabled="!run || flow.busy.value" @click="analyze">
        <ScanSearch />{{ flow.busy.value ? '分析中…' : '分析与澄清' }}
      </button>
    </div>
    <p>检查重复、歧义、遗漏、冲突、依赖、风险六类问题，逐条显示证据、置信依据、受影响编号与处理状态。保存人工答复后继续；未答复问题保持可见。</p>
    <VersionBar :version="flow.version.value" :versions="versions.list.value" @select="flow.selectVersion" />
    <div v-if="flow.error.value" class="error">{{ flow.error.value }}</div>
    <div v-if="!flow.version.value" class="empty"><Inbox /><strong>尚无草稿版本</strong>先完成 W04 抽取与建模</div>
    <template v-else>
      <div class="row wrap tabs">
        <button v-for="t in types" :key="t" :class="{ chosen: filter === t }" @click="filter = t">
          {{ t === 'ALL' ? '全部' : issueTypeText[t] }}（{{ t === 'ALL' ? issues.length : issues.filter(i => i.issueType === t).length }}）
        </button>
      </div>
      <div class="columns">
        <div>
          <div class="scroll">
            <table>
              <thead><tr><th>类型</th><th>问题</th><th>受影响需求</th><th>状态</th></tr></thead>
              <tbody>
                <tr v-for="i in filtered" :key="i.issueId" :class="{ picked: str(i.issueId) === selectedId }" @click="pick(i)">
                  <td>{{ issueTypeText[i.issueType] || i.issueType }}</td>
                  <td>{{ i.description }}</td>
                  <td>{{ (i.requirementIds || []).map(id => (requirements.find(r => str(r.requirementId) === str(id)) || {}).code || '#' + id).join('、') || '—' }}</td>
                  <td><span class="tag" :class="i.state === 'OPEN' ? 'state-pending' : 'state-confirmed'">{{ issueStateText[i.state] || i.state }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="!filtered.length" class="empty"><Inbox /><strong>该类型暂无问题</strong></div>
        </div>
        <article v-if="selected" class="detail">
          <h3>{{ issueTypeText[selected.issueType] || selected.issueType }} · {{ issueStateText[selected.state] || selected.state }}</h3>
          <h4>问题</h4><p>{{ selected.description }}</p>
          <h4>证据</h4><p>{{ selected.evidence || '—' }}</p>
          <h4>置信依据</h4><p>{{ selected.confidenceBasis || '—' }}</p>
          <h4>影响范围</h4><p>{{ selected.impact || '—' }}</p>
          <h4>建议方案</h4><p>{{ selected.optionsText || '—' }}</p>
          <h4>人工答复记录</h4><pre v-if="selected.reply">{{ selected.reply }}</pre><p v-else class="muted">尚未答复</p>
          <template v-if="editable">
            <label>本次答复
              <textarea v-model="draft.reply" rows="3" placeholder="填写业务方答复或人工判定" :disabled="saving"></textarea>
            </label>
            <div class="row wrap">
              <button :class="{ chosen: draft.state === 'RESOLVE' }" :disabled="saving" @click="draft.state = 'RESOLVE'"><Check />标记已处理</button>
              <button :class="{ chosen: draft.state === 'REOPEN' }" :disabled="saving" @click="draft.state = 'REOPEN'">重新打开</button>
            </div>
            <details>
              <summary>受影响需求（{{ draft.requirementIds.length }} 条）</summary>
              <label v-for="r in requirements" :key="r.requirementId" class="check">
                <input type="checkbox" :value="str(r.requirementId)" v-model="draft.requirementIds"> {{ r.code }} {{ r.description }}
              </label>
            </details>
            <div class="row wrap">
              <button :disabled="saving || !draft.reply.trim()" @click="save">保存答复</button>
              <button class="primary" :disabled="saving || !draft.reply.trim()" @click="evaluate"><Sparkles />{{ saving ? '处理中…' : '让智能体评估答复' }}</button>
            </div>
            <small>「让智能体评估」会调用澄清智能体判断答复是否解决该问题：回答含糊时保持待处理并给出后续方案；也可直接保存人工判定。</small>
          </template>
          <p v-else class="muted">当前版本状态（{{ flow.version.value.state }}）不允许修改问题，需退回或建立新版本后再处理。</p>
        </article>
        <div v-else class="empty"><Inbox /><strong>选择一个要处理的问题</strong>查看证据并填写人工答复</div>
      </div>
    </template>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 6px; } h4 { margin: 12px 0 4px; font-size: 13px; color: #475569; }
.picked { background: #f6f9ff; }
td { cursor: pointer; vertical-align: top; }
.check { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.check input { width: auto; margin: 0; }
select { height: 34px; margin: 0; width: auto; }
</style>
