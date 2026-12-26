<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, RefreshCw } from 'lucide-vue-next'
import * as api from '../../api/copywriting.js'
import RowReview from './RowReview.vue'

const props = defineProps({ run: Object })
const runId = computed(() => props.run?.runId)
const batches = ref([]), batchId = ref(''), rows = ref([])
const file = ref(null), source = ref(''), fileInput = ref(null)
const reviewer = ref(''), selected = ref([]), expanded = ref('')
const busy = ref(false), progress = ref(''), error = ref(''), notice = ref('')
const page = ref(1), filter = ref('all'), query = ref('')
const batchActive = ref(false), stopping = ref(false)
const completed = ref(0), total = ref(0)
let revision = 0

const labels = { PENDING: '待校验', PASS: '通过', FAIL: '未通过', NEED_INFO: '待补充资料' }
const authorized = r => !!r.authorizedAt && r.checkState === 'PASS'
const eligible = r => r.checkState === 'PASS' && !authorized(r) && !r.receiptId
const pending = r => authorized(r) && r.submitState === 'PENDING'
const failed = r => r.submitState === 'FAILED'
const generatable = r => !r.generatedText && r.checkState !== 'NEED_INFO' && !r.receiptId
const checkable = r => !!r.generatedText && !authorized(r) && r.checkState !== 'PASS'
const count = predicate => rows.value.filter(predicate).length
const filters = [
  ['all', '总行数', () => true], ['pass', '通过', r => r.checkState === 'PASS'],
  ['missing', '待补充', r => r.checkState === 'NEED_INFO'], ['invalid', '未通过', r => r.checkState === 'FAIL'],
  ['approved', '已授权', authorized], ['success', '提交成功', r => r.submitState === 'SUCCESS'],
  ['failed', '提交失败', failed],
]
const filtered = computed(() => {
  const match = filters.find(item => item[0] === filter.value)[2]
  const term = query.value.trim().toLowerCase()
  return rows.value.filter(r => match(r) && (!term || String(r.rowNo) === term ||
    r.originalText.toLowerCase().includes(term) || r.generatedText?.toLowerCase().includes(term)))
})
const pageSize = 10
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const chosen = computed(() => rows.value.filter(r => selected.value.includes(r.id)))
const selectable = computed(() => visible.value.filter(eligible))
const allChecked = computed(() => selectable.value.length > 0 && selectable.value.every(r => selected.value.includes(r.id)))
function togglePage() {
  const ids = selectable.value.map(r => r.id)
  selected.value = allChecked.value ? selected.value.filter(id => !ids.includes(id)) : [...new Set([...selected.value, ...ids])]
}

function changePage(n) {
  page.value = n
  expanded.value = ''
}
watch([filter, query], () => changePage(1))
watch(pages, n => { if (page.value > n) changePage(n) })
function clearRows() {
  rows.value = []
  selected.value = []
  filter.value = 'all'
  query.value = ''
  changePage(1)
}

async function reload(run, batch, token) {
  const result = await api.listRows(run, batch)
  if (token !== revision) return
  rows.value = result
  selected.value = []
}

async function perform(action) {
  const token = ++revision
  busy.value = true
  error.value = ''
  notice.value = ''
  progress.value = ''
  try { await action(runId.value, batchId.value, token) }
  catch (e) { if (token === revision) error.value = e.message }
  finally {
    if (token === revision) {
      busy.value = false
      batchActive.value = false
      progress.value = ''
    }
  }
}

function loadBatches() {
  perform(async (run, batch, token) => {
    const list = await api.listBatches(run)
    if (token !== revision) return
    batches.value = list
    batchId.value = list.some(b => b.id === batch) ? batch : list[0]?.id || ''
    if (batchId.value) await reload(run, batchId.value, token)
    else clearRows()
  })
}

onBeforeUnmount(() => { ++revision })
watch(runId, id => {
  ++revision
  clearRows()
  batches.value = []
  batchId.value = ''
  file.value = null
  if (fileInput.value) fileInput.value.value = ''
  source.value = ''
  reviewer.value = ''
  busy.value = false
  batchActive.value = false
  progress.value = ''
  error.value = ''
  notice.value = ''
  if (id) loadBatches()
}, { immediate: true })

function switchBatch(event) {
  clearRows()
  batchId.value = event.target.value
  perform(reload)
}

function upload() {
  perform(async (run, _, token) => {
    const result = await api.importWorkbook(run, file.value, source.value)
    if (token !== revision) return
    clearRows()
    batches.value.unshift(result)
    batchId.value = result.id
    file.value = null
    fileInput.value.value = ''
    await reload(run, result.id, token)
  })
}

function processRows(generate) {
  perform(async (run, batch, token) => {
    const targets = rows.value.filter(generate ? generatable : checkable)
    const action = generate ? api.generateRow : api.checkRow
    total.value = targets.length
    completed.value = 0
    batchActive.value = true
    stopping.value = false
    expanded.value = ''
    try {
      for (const r of targets) {
        if (token !== revision || stopping.value) break
        progress.value = (generate ? '正在生成' : '正在校验') + '第 ' + r.rowNo + ' 行'
        await action(run, batch, r.id)
        if (token !== revision) return
        completed.value++
        if (completed.value % 3 === 0 && completed.value < total.value) await reload(run, batch, token)
      }
    } finally { if (token === revision) await reload(run, batch, token) }
    if (token !== revision) return
    const title = stopping.value ? '批处理已停止' : (generate ? '生成结束' : '校验结束')
    const ids = new Set(targets.slice(0, completed.value).map(r => r.id))
    const issues = count(r => ids.has(r.id) && r.checkState === 'FAIL')
    notice.value = title + '，已处理 ' + completed.value + ' 行。' + (issues ? issues + ' 行未通过，可筛选查看原因。' : '')
  })
}

function mutate(action, message = '') {
  perform(async (run, batch, token) => {
    await action(run, batch)
    if (token !== revision) return
    await reload(run, batch, token)
    if (token === revision) notice.value = message
  })
}

function revise(row, showDraft) {
  perform(async (run, batch, token) => {
    progress.value = '正在按核验意见修订第 ' + row.rowNo + ' 行…'
    const result = await api.reviseRow(run, batch, row.id, row.generatedText)
    if (token !== revision) return
    showDraft(result.text)
    notice.value = result.text === row.generatedText ? '模型返回相同内容，请手动核对。' : '改写稿已填入编辑框，请核对后保存。'
  })
}

function allow() {
  const list = chosen.value
  if (!window.confirm('授权人：' + reviewer.value + '。确认授权第 ' + list.map(r => r.rowNo).join('、') + ' 行，共 ' + list.length + ' 行？')) return
  mutate((run, batch) => api.authorize(run, batch, reviewer.value, Object.fromEntries(list.map(r => [r.id, r.generatedText]))),
    '已授权 ' + list.length + ' 行，可自动填报。')
}

function submit(retry) {
  perform(async (run, batch, token) => {
    const targets = rows.value.filter(retry ? failed : pending)
    progress.value = '正在通过测试表单提交 ' + targets.length + ' 行，请稍候…'
    try { await api.submitBatch(run, batch, retry) }
    finally { if (token === revision) await reload(run, batch, token) }
    if (token !== revision) return
    const ids = new Set(targets.map(r => r.id))
    const successes = count(r => ids.has(r.id) && r.receiptId)
    notice.value = '本次收到 ' + successes + ' 张回执。' + (count(failed) ? '请查看提交失败原因，排除问题后重试。' : '')
  })
}
</script>

<template>
  <div class="copywriting">
    <div class="row title wrap">
      <h1>文案填报</h1>
      <div class="spacer"></div>
      <RouterLink v-if="batchId" :to="{ path: '/test-form', query: { runId, batchId } }" target="_blank">打开测试表单 ↗</RouterLink>
      <a v-if="rows.length && !busy" :href="api.exportUrl(runId, batchId)" download><Download />导出整批结果</a>
    </div>
    <section class="card box">
      <p v-if="!runId">请先在右上角新建任务，或打开已有任务。</p>
      <fieldset :disabled="busy || !runId" class="inputs">
        <div class="row wrap align">
          <label class="grow">Excel 样表<input ref="fileInput" type="file" accept=".xlsx" @change="file = $event.target.files[0]"></label>
          <label class="grow">来源及使用授权<input v-model.trim="source" maxlength="500" placeholder="例如：小组提供，限课程作业"></label>
          <button class="primary" :disabled="!file || !source" @click="upload"><FileSpreadsheet />导入 Excel</button>
        </div>
        <div v-if="batches.length || error" class="row wrap align">
          <label class="grow">当前批次<select :value="batchId" :disabled="!batches.length" @change="switchBatch">
            <option v-for="b in batches" :key="b.id" :value="b.id">#{{ b.id }} · {{ b.sourceRef }}</option>
          </select></label>
          <button @click="loadBatches"><RefreshCw />刷新</button>
        </div>
      </fieldset>
      <div v-if="!rows.length && !busy" class="hint">上传 .xlsx 文件，Sheet1 首行需包含“面料特点”列。每次导入创建独立批次。</div>
      <div v-if="error" class="error" role="alert">{{ error }}</div>
    </section>

    <section v-if="rows.length" class="card box">
      <div class="metrics">
        <button v-for="[key, title, match] in filters" :key="key" :aria-pressed="filter === key" :disabled="busy"
          @click="filter = filter === key ? 'all' : key">{{ title }} <b>{{ count(match) }}</b></button>
      </div>
      <fieldset :disabled="busy" class="inputs">
        <div class="row wrap">
          <button :disabled="!count(generatable)" @click="processRows(true)">批量生成</button>
          <button :disabled="!count(checkable)" @click="processRows(false)">校验文案</button>
          <label class="row reviewer">授权人<input v-model.trim="reviewer" maxlength="100" placeholder="输入姓名"></label>
          <button :disabled="!selected.length || !reviewer" @click="allow">人工授权（{{ selected.length }}）</button>
          <button class="primary" :disabled="!count(pending)" @click="submit(false)">自动填报（{{ count(pending) }}）</button>
          <button :disabled="!count(failed)" @click="submit(true)">重试失败行（{{ count(failed) }}）</button>
        </div>
        <div class="row wrap">
          <input v-model="query" type="search" aria-label="搜索行号、面料或文案" placeholder="搜索行号、面料或文案">
          <button v-if="filter !== 'all' || query" class="link" @click="filter = 'all'; query = ''">清除筛选</button>
          <small>整批待生成 {{ count(generatable) }} 行 · 待校验或复核 {{ count(checkable) }} 行，筛选只影响列表显示</small>
        </div>
      </fieldset>
      <div v-if="chosen.length" class="hint">已选原行 {{ chosen.map(r => r.rowNo).join('、') }} <button class="link" :disabled="busy" @click="selected = []">取消选择</button></div>
      <div v-if="busy" role="status" class="row wrap hint">
        {{ progress || '处理中…' }}
        <template v-if="batchActive">
          <progress :value="completed" :max="total"></progress>{{ completed }} / {{ total }}
          <button :disabled="stopping" @click="stopping = true">{{ stopping ? '正在停止…' : '处理完本行后停止' }}</button>
        </template>
      </div>
      <div v-else-if="notice" class="hint" role="status">{{ notice }}</div>
      <div class="hint">目标 50–65 字。{{ rows[0].countRule }}。点原行号可补充资料或单独处理。</div>
      <div class="scroll" v-if="visible.length">
        <table>
          <thead><tr>
            <th><input type="checkbox" aria-label="全选本页可授权行" :checked="allChecked" :disabled="busy || !selectable.length" @change="togglePage"></th>
            <th>原行</th><th>面料特点</th><th>生成文案</th><th>字数</th><th>校验</th><th>授权人</th><th>提交 / 回执</th>
          </tr></thead>
          <tbody><template v-for="r in visible" :key="r.id">
            <tr class="line" :class="{ open: expanded === r.id }">
              <td><input v-model="selected" type="checkbox" :aria-label="'选择第 ' + r.rowNo + ' 行'" :value="r.id" :disabled="busy || !eligible(r)"></td>
              <td><button class="link" :disabled="busy" :aria-expanded="expanded === r.id" @click="expanded = expanded === r.id ? '' : r.id">
                <component :is="expanded === r.id ? ChevronDown : ChevronRight" />{{ r.rowNo }}</button></td>
              <td>{{ r.originalText || '原列为空' }}<small v-if="r.supplement">已补充</small></td>
              <td class="copy">{{ r.generatedText || '—' }}</td>
              <td :class="{ warn: r.charCount != null && (r.charCount < 50 || r.charCount > 65) }">{{ r.charCount ?? '—' }}</td>
              <td class="verdict">
                <span :class="['state', r.checkState]">{{ r.checkState === 'PENDING' && !r.generatedText ? '待生成' : labels[r.checkState] }}</span>
                <small v-if="r.checkState !== 'PASS' && r.checkNote" class="summary">{{ r.checkNote }}</small>
                <button v-if="r.checkState === 'FAIL'" class="link" :disabled="busy" @click="expanded = r.id">查看并修订</button>
                <button v-if="r.checkState === 'NEED_INFO'" class="link" :disabled="busy" @click="expanded = r.id">补充资料</button>
              </td>
              <td>{{ r.authorizedBy || '—' }}</td>
              <td><button v-if="r.receiptId" class="link" :disabled="busy" @click="expanded = r.id">回执 #{{ r.receiptId }}</button>
                <template v-else-if="failed(r)"><span class="warn">提交失败</span><small>{{ r.failureReason }}</small></template>
                <span v-else>{{ pending(r) ? '待提交' : '未提交' }}</span></td>
            </tr>
            <tr v-if="expanded === r.id"><td colspan="8" class="details">
              <RowReview :row="r" :busy="busy" @close="expanded = ''"
                @save="text => mutate((run, batch) => api.editRow(run, batch, r.id, text, r.generatedText), '已保存，请重新校验。')"
                @supplement="(facts, sourceRef) => mutate((run, batch) => api.supplement(run, batch, r.id, facts, sourceRef), '原行 ' + r.rowNo + ' 已补充，可继续生成。')"
                @revise="showDraft => revise(r, showDraft)"
                @generate="mutate((run, batch) => api.generateRow(run, batch, r.id))"
                @check="mutate((run, batch) => api.checkRow(run, batch, r.id))" />
            </td></tr>
          </template></tbody>
        </table>
      </div>
      <p v-else class="hint">没有符合条件的原行，请调整筛选条件。</p>
      <div class="row pager">
        <small>共 {{ filtered.length }} 行</small><div class="spacer"></div>
        <button :disabled="busy || page <= 1" @click="changePage(page - 1)">上一页</button>
        <span>{{ page }} / {{ pages }}</span><button :disabled="busy || page >= pages" @click="changePage(page + 1)">下一页</button>
      </div>
    </section>
    <div v-else-if="busy" class="hint" role="status">正在加载…</div>
  </div>
</template>

<style scoped>
.copywriting { min-width: 0; }
.inputs { grid-template-columns: minmax(0, 1fr); min-width: 0; gap: 14px; }
section + section { margin-top: 16px; }
.align { align-items: end; }
.grow { display: grid; flex: 1 1 240px; gap: 5px; min-width: 0; }
.grow input, .grow select { width: 100%; max-width: 100%; }
select { min-width: 0; height: 37px; border: 1px solid #d8dfe9; padding: 0 8px; border-radius: 7px; color: inherit; font: inherit; }
input[type=file] { padding: 5px; }
input[type=checkbox] { width: 16px; height: 16px; margin: 3px 0; accent-color: var(--blue); }
.reviewer { white-space: nowrap; }
.reviewer input { width: 112px; }
a { color: var(--blue); display: inline-flex; align-items: center; gap: 5px; }
.hint { margin-top: 12px; color: #53657b; font-size: 13px; }
[role=status] { color: #154eab; background: #f0f6ff; padding: 8px 12px; border-radius: 6px; }
.metrics { display: flex; flex-wrap: wrap; gap: 5px; border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 16px; }
.metrics button { border: none; padding: 0 10px; color: #52637a; }
.metrics button[aria-pressed=true] { background: #eaf2ff; color: #154eab; }
.metrics b { font-size: 17px; font-variant-numeric: tabular-nums; }
table { min-width: 805px; }
th, td { padding: 12px 9px; vertical-align: top; }
td small { display: block; margin-top: 5px; }
.copy { width: 31%; }
.verdict { width: 18%; }
.state { font-size: 12px; background: #eef2f7; padding: 3px 6px; border-radius: 4px; }
.PASS { color: #0e6849; background: #e6f7ee; }
.FAIL, .warn { color: #a22d1b; }
.FAIL { background: #fff0ed; }
.NEED_INFO { color: #935010; background: #fff4da; }
.summary { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.verdict .link { display: block; margin-top: 6px; }
.open { background: #f7faff; }
.details { padding: 0; }
.pager { padding: 14px 0 0; }
@media (max-width: 760px) {
  .metrics button { padding: 0 6px; }
  table, tbody { display: block; min-width: 0; }
  thead { display: none; }
  .line { display: grid; grid-template-columns: 24px 54px 1fr auto; align-items: start; gap: 7px; border-top: 1px solid var(--border); padding: 12px 2px; }
  .line td { width: auto; display: block; padding: 0; border: 0; }
  .line td:nth-child(4) { grid-area: 2 / 1 / 3 / -1; }
  .line td:nth-child(5) { grid-area: 1 / 4; }
  .line td:nth-child(5)::after { content: ' 字'; }
  .line td:nth-child(6) { grid-area: 3 / 1 / 4 / -1; }
  .line td:nth-child(7) { grid-area: 4 / 1 / 5 / 4; }
  .line td:nth-child(7)::before { content: '授权人 '; color: var(--muted); }
  .line td:nth-child(8) { grid-area: 4 / 4; }
  tr:has(.details), .details { display: block; }
}
</style>
