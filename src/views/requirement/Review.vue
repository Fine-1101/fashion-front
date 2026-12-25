<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { BadgeCheck, Ban, FilePlus2, Lock, ShieldCheck, Undo2 } from 'lucide-vue-next'
import { useRequirementFlow } from './useRequirementFlow.js'
import { useVersions } from './useVersions.js'
import VersionBar from './VersionBar.vue'
import {
  addRequirement, editRequirement, newVersion, reviewVersion, versionSummary, discardVersion,
} from '../../api/requirement.js'
import {
  kindText, reviewStateText, versionStateText, decisionText, str, timeText, qualityText,
} from './requirementKit.js'

const props = defineProps({ run: Object })
const flow = useRequirementFlow(props)
const versions = useVersions(() => flow.runId.value)
const summary = ref(null)
const reviewer = ref(sessionStorage.getItem('requirement-reviewer') || '')
const note = ref('')
const saving = ref(false)
const selected = ref(null)
const edit = reactive({ description: '', acceptance: '', actor: '', constraintsText: '', impact: '', goal: '', scenario: '', qualityText: '' })
const add = reactive({ actor: '', description: '', acceptance: '', kind: 'FUNCTIONAL' })
const addOpen = ref(false)
const newVersionNo = ref('')

const version = computed(() => flow.version.value)
const rows = computed(() => version.value?.requirements || [])
const reviews = computed(() => [...(version.value?.reviews || [])].reverse())
const editable = computed(() => ['DRAFT', 'RETURNED'].includes(version.value?.state || ''))
const pending = computed(() => rows.value.filter(r => r.reviewState !== 'CONFIRMED'))
const confirmed = computed(() => rows.value.filter(r => r.reviewState === 'CONFIRMED'))

async function loadSummary() {
  summary.value = null
  if (!version.value) return
  try { summary.value = await versionSummary(version.value.versionId) } catch { summary.value = null }
}
watch(version, loadSummary, { immediate: true })

function rememberReviewer() { if (reviewer.value.trim()) sessionStorage.setItem('requirement-reviewer', reviewer.value.trim()) }

function pick(row) {
  selected.value = str(selected.value) === str(row.requirementId) ? null : row
  if (!selected.value) return
  Object.assign(edit, {
    description: row.description || '', acceptance: row.acceptance || '', actor: row.actor || '',
    constraintsText: row.constraintsText || '', impact: row.impact || '', goal: row.goal || '',
    scenario: row.scenario || '', qualityText: row.qualityJson ? JSON.stringify(row.qualityJson) : '',
  })
}

function qualityJsonFromText(text) {
  if (!text || !text.trim()) return undefined
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch { /* 非 JSON 时按文本字段处理 */ }
  return { attribute: text.trim() }
}

async function act(decision) {
  if (!version.value) return
  if (!reviewer.value.trim()) { ElMessage.warning('请先填写审核人'); return }
  saving.value = true
  try {
    rememberReviewer()
    await reviewVersion(version.value.versionId, { decision, reviewer: reviewer.value.trim(), note: note.value.trim() || undefined })
    ElMessage.success(`已${decisionText[decision]}`)
    note.value = ''
    await versions.load()
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}

async function editOne(decision) {
  if (!selected.value) return
  if (!reviewer.value.trim()) { ElMessage.warning('请先填写审核人'); return }
  if (decision === 'EDIT' && !edit.description.trim()) { ElMessage.warning('需求描述不能为空'); return }
  saving.value = true
  try {
    rememberReviewer()
    const body = { decision, reviewer: reviewer.value.trim(), note: note.value.trim() || undefined }
    if (decision === 'EDIT') {
      Object.assign(body, {
        description: edit.description.trim(), acceptance: edit.acceptance.trim() || undefined,
        actor: edit.actor.trim() || undefined, constraintsText: edit.constraintsText.trim() || undefined,
        impact: edit.impact.trim() || undefined, goal: edit.goal.trim() || undefined,
        scenario: edit.scenario.trim() || undefined, qualityJson: qualityJsonFromText(edit.qualityText),
        confirm: true,
      })
    }
    await editRequirement(version.value.versionId, selected.value.requirementId, body)
    ElMessage.success(decision === 'EDIT' ? '已保存修改并确认' : decision === 'APPROVE' ? '已确认该条需求' : '已退回该条需求')
    selected.value = null
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}

async function createRequirement() {
  if (!version.value) return
  if (!reviewer.value.trim()) { ElMessage.warning('请先填写审核人'); return }
  if (!add.actor.trim() || !add.description.trim() || !add.acceptance.trim()) { ElMessage.warning('请填写角色、需求描述与验收条件'); return }
  saving.value = true
  try {
    rememberReviewer()
    await addRequirement(version.value.versionId, { fields: { ...add }, reviewer: reviewer.value.trim() })
    ElMessage.success('已补充需求（待确认）')
    Object.assign(add, { actor: '', description: '', acceptance: '', kind: 'FUNCTIONAL' })
    addOpen.value = false
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}

async function forkVersion() {
  if (!version.value) return
  if (!reviewer.value.trim()) { ElMessage.warning('请先填写审核人'); return }
  saving.value = true
  try {
    rememberReviewer()
    const created = await newVersion(version.value.versionId, { reviewer: reviewer.value.trim(), versionNo: newVersionNo.value.trim() || undefined })
    ElMessage.success(`已建立新版本 ${created.versionNo}`)
    newVersionNo.value = ''
    await versions.load()
    await flow.selectVersion(created.versionId)
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}

async function discard() {
  if (!version.value || !editable.value) return
  saving.value = true
  try {
    await discardVersion(flow.runId.value, version.value.versionId)
    ElMessage.success('已放弃该草稿')
    await versions.load()
    await flow.router.replace({ query: { ...flow.route.query, versionId: undefined } })
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
</script>

<template>
  <section class="card box">
    <div class="row">
      <h2>审核与发布</h2><span class="tag">W07</span>
      <div class="spacer"></div>
      <button v-if="version && version.state === 'APPROVED'" @click="flow.router.push({ path: '/documents', query: { runId: flow.runId.value, versionId: flow.versionId.value } })">
        <FilePlus2 />去成果中心生成文档
      </button>
    </div>
    <p>记录审核人，支持逐条修改、确认或退回；批准后锁定版本（冻结），未确认内容单列。修改已批准版本需通过反馈建立新版本（见「验证评估」的反馈与回归）。</p>
    <VersionBar :version="version" :versions="versions.list.value" @select="flow.selectVersion" />
    <div class="row wrap">
      <label>审核人 <input v-model.trim="reviewer" aria-label="审核人" placeholder="本次审核人姓名" class="reviewer"></label>
      <label class="note">意见（选填） <input v-model.trim="note" aria-label="审核意见" placeholder="审核意见或退回原因"></label>
    </div>
    <div v-if="flow.error.value" class="error">{{ flow.error.value }}</div>
    <div v-if="!version" class="empty"><ShieldCheck /><strong>尚无草稿版本</strong>先完成 W04–W06 后再审核</div>
    <template v-else>
      <div class="row wrap actions">
        <template v-if="editable">
          <button :disabled="saving || !reviewer" @click="act('SUBMIT')">提交审核</button>
          <button class="primary" :disabled="saving || !reviewer" @click="act('APPROVE')"><BadgeCheck />批准并冻结</button>
          <button :disabled="saving || !reviewer" @click="act('RETURN')"><Undo2 />退回</button>
          <button v-if="version.state === 'DRAFT'" :disabled="saving" @click="discard"><Ban />放弃草稿</button>
        </template>
        <template v-else-if="version.state === 'PENDING_REVIEW'">
          <button class="primary" :disabled="saving || !reviewer" @click="act('APPROVE')"><BadgeCheck />批准并冻结</button>
          <button :disabled="saving || !reviewer" @click="act('RETURN')"><Undo2 />退回给编辑</button>
        </template>
        <template v-else>
          <span class="tag state-confirmed"><Lock />已批准并冻结：{{ version.approvedBy }} · {{ timeText(version.approvedAt) }}</span>
          <button :disabled="saving || !reviewer" @click="forkVersion">基于此版本建立新版本</button>
          <input v-model.trim="newVersionNo" class="nos" aria-label="新版本号" placeholder="版本号（选填，默认自动）">
        </template>
      </div>

      <div v-if="summary" class="d01">
        <h4>D01 · 版本指标与检查</h4>
        <div class="metrics">
          <div><strong>{{ summary.requirementCount }}</strong><span>需求数</span></div>
          <div><strong>{{ summary.functionalCount }}</strong><span>功能需求</span></div>
          <div><strong>{{ summary.nonFunctionalCount }}</strong><span>非功能需求</span></div>
          <div><strong>{{ summary.qualityAttributeCount }}</strong><span>质量属性类别</span></div>
          <div><strong>{{ summary.confirmedCount }}</strong><span>已确认</span></div>
          <div><strong>{{ summary.pendingCount }}</strong><span>待确认</span></div>
          <div><strong>{{ summary.sourceCount }}</strong><span>来源片段</span></div>
          <div><strong>{{ summary.materialCount }}</strong><span>资料来源</span></div>
          <div><strong>{{ summary.openIssueCount }}</strong><span>未处理问题</span></div>
          <div><strong>{{ summary.mustCount }}</strong><span>MUST 需求</span></div>
        </div>
        <small>课程目标（不是小样本拦截条件）：至少 4 类来源、30 条原始记录、20 条经确认需求，其中功能需求 ≥10、非功能需求 ≥5、质量属性 ≥3 类。来源片段为当前版本需求引用的不同片段数，资料数为这些片段所属的资料数；来源类别与测试映射由 A（资料清单/W02）与 E（用例）提供，此处不重复统计。</small>
        <p v-if="summary.qualityAttributes?.length">已覆盖质量属性：{{ summary.qualityAttributes.join('、') }}</p>
      </div>

      <div class="columns">
        <div>
          <div class="row wrap tabs">
            <button :class="{ chosen: true }">待确认 {{ pending.length }}</button>
            <button class="link" :disabled="saving || !reviewer" @click="addOpen = !addOpen"><FilePlus2 />{{ addOpen ? '收起补充' : '补充遗漏需求' }}</button>
          </div>
          <form v-if="addOpen" class="add-form" @submit.prevent="createRequirement">
            <div class="row wrap">
              <select v-model="add.kind" aria-label="需求类型">
                <option v-for="(label, key) in kindText" :key="key" :value="key">{{ label }}</option>
              </select>
              <input v-model.trim="add.actor" aria-label="补充角色" placeholder="角色" required>
            </div>
            <textarea v-model="add.description" aria-label="补充需求描述" rows="2" placeholder="需求描述" required></textarea>
            <input v-model.trim="add.acceptance" aria-label="补充验收条件" placeholder="验收条件" required>
            <button type="submit" class="primary" :disabled="saving">保存补充需求</button>
          </form>
          <div class="scroll">
            <table>
              <thead><tr><th>编号</th><th>类型</th><th>需求描述</th><th>确认状态</th></tr></thead>
              <tbody>
                <tr v-for="r in pending" :key="r.requirementId" :class="{ picked: selected && str(selected.requirementId) === str(r.requirementId) }" @click="pick(r)">
                  <td>{{ r.code }}</td><td>{{ kindText[r.kind] || r.kind }}</td><td>{{ r.description }}</td>
                  <td><span class="tag">{{ reviewStateText[r.reviewState] || r.reviewState }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="!pending.length" class="empty small-empty"><strong>全部需求已确认</strong></div>
          <h4>已确认 {{ confirmed.length }} 条</h4>
          <div class="scroll">
            <table>
              <tbody>
                <tr v-for="r in confirmed" :key="r.requirementId" :class="{ picked: selected && str(selected.requirementId) === str(r.requirementId) }" @click="pick(r)">
                  <td>{{ r.code }}</td><td>{{ kindText[r.kind] || r.kind }}</td><td>{{ r.description }}</td>
                  <td><span class="tag state-confirmed">{{ reviewStateText[r.reviewState] }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <article v-if="selected" class="detail">
            <h3>{{ selected.code }} · {{ kindText[selected.kind] || selected.kind }}</h3>
            <p v-if="!editable" class="muted">当前版本不可修改（{{ versionStateText[version.state] || version.state }}）。</p>
            <template v-if="editable">
              <label>角色<input v-model.trim="edit.actor"></label>
              <label>需求描述<textarea v-model="edit.description" rows="2"></textarea></label>
              <label>验收条件<textarea v-model="edit.acceptance" rows="2"></textarea></label>
              <div class="row wrap">
                <label class="half">目标<input v-model.trim="edit.goal"></label>
                <label class="half">场景<input v-model.trim="edit.scenario"></label>
              </div>
              <label>业务约束<input v-model.trim="edit.constraintsText"></label>
              <label>影响范围<input v-model.trim="edit.impact"></label>
              <label>质量属性（JSON 或文字）<input v-model.trim="edit.qualityText" :placeholder="qualityText(selected.qualityJson) || 'attribute/condition/metric/threshold/testMethod'"></label>
              <div class="row wrap">
                <button class="primary" :disabled="saving || !reviewer" @click="editOne('EDIT')">保存修改并确认</button>
                <button :disabled="saving || !reviewer" @click="editOne('APPROVE')">确认</button>
                <button :disabled="saving || !reviewer" @click="editOne('RETURN')">退回此条</button>
              </div>
              <small>修改会记录修订前后差异（review_record）；保存后该条标记为已确认。</small>
            </template>
            <template v-else>
              <p>{{ selected.description }}</p>
              <p><strong>验收条件：</strong>{{ selected.acceptance || '—' }}</p>
            </template>
          </article>
          <h4>修订与评审记录 {{ reviews.length }} 条</h4>
          <div class="scroll records">
            <table>
              <thead><tr><th>时间</th><th>审核人</th><th>动作</th><th>对象</th><th>意见</th><th>差异</th></tr></thead>
              <tbody>
                <tr v-for="rv in reviews" :key="rv.reviewId">
                  <td>{{ timeText(rv.createdAt) }}</td><td>{{ rv.reviewer }}</td>
                  <td>{{ decisionText[rv.decision] || rv.decision }}</td>
                  <td>{{ rv.requirementId ? '需求 #' + rv.requirementId : '整版' }}</td>
                  <td>{{ rv.note || '—' }}</td>
                  <td><details v-if="rv.changesJson"><summary>修订前后</summary><pre>{{ rv.changesJson }}</pre></details><span v-else>—</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="!reviews.length" class="empty small-empty"><strong>暂无评审记录</strong></div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 6px; } h4 { margin: 16px 0 6px; font-size: 13px; color: #475569; }
.reviewer { width: 190px; }
.note { flex: 1; min-width: 260px; }
.actions { margin: 10px 0; }
.nos { width: 190px; margin: 0; }
.d01 { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin: 8px 0 6px; }
.metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(88px, 1fr)); gap: 8px; margin: 8px 0; }
.metrics div { background: #f8fafd; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; }
.metrics strong { font-size: 18px; color: #1f2937; }
.metrics span { font-size: 12px; color: var(--muted); }
.picked { background: #f6f9ff; }
td { cursor: pointer; vertical-align: top; }
.detail { border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
.detail label { display: block; margin-top: 8px; }
.half { flex: 1; min-width: 140px; }
.add-form { border: 1px dashed var(--border); border-radius: 8px; padding: 10px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 8px; }
.add-form input, .add-form textarea { margin-top: 0; }
.add-form select { height: 34px; margin: 0; width: auto; }
.small-empty { min-height: 80px; }
.records { max-height: 340px; }
pre { max-height: 240px; overflow: auto; }
select { height: 34px; margin: 0; width: auto; }
</style>
