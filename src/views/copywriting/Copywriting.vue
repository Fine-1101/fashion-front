<script setup>
import { computed, ref, watch } from 'vue'
import * as api from '../../api/copywriting.js'

const props = defineProps({ run: Object })
const runId = computed(() => props.run?.runId)
const batches = ref([]), batchId = ref(''), rows = ref([])
const file = ref(null), source = ref(''), fileInput = ref(null)
const reviewer = ref(''), selected = ref([]), editor = ref(null), draft = ref('')
const busy = ref(false), progress = ref(''), error = ref(''), page = ref(1)
let revision = 0
const pageSize = 10
const pages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize)))
const visible = computed(() => rows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const count = predicate => rows.value.filter(predicate).length
const authorized = row => !!row.authorizedAt && row.checkState === 'PASS'
const pending = computed(() => count(r => authorized(r) && r.submitState === 'PENDING'))
const failed = computed(() => count(r => r.submitState === 'FAILED'))
const generatable = r => !r.generatedText && r.checkState !== 'NEED_INFO' && r.submitState !== 'SUCCESS'
const checkable = r => !!r.generatedText && !authorized(r) && r.submitState !== 'SUCCESS'
const labels = { PENDING: '待处理', PASS: '通过', FAIL: '未通过', NEED_INFO: '待补充资料', SUCCESS: '成功', FAILED: '失败' }
const chosen = computed(() => rows.value.filter(r => selected.value.includes(r.id)))

function clearRows() {
  rows.value = []
  selected.value = []
  editor.value = null
  page.value = 1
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
  progress.value = ''
  try { await action(runId.value, batchId.value, token) }
  catch (e) { if (token === revision) error.value = e.message }
  finally {
    if (token === revision) { busy.value = false; progress.value = '' }
  }
}

async function loadBatches() {
  await perform(async (run, batch, token) => {
    const list = await api.listBatches(run)
    if (token !== revision) return
    batches.value = list
    batchId.value = list.some(b => b.id === batch) ? batch : list[0]?.id || ''
    if (batchId.value) await reload(run, batchId.value, token)
  })
}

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
  progress.value = ''
  error.value = ''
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
    try {
      for (const [i, r] of targets.entries()) {
        if (token !== revision) return
        progress.value = (generate ? '正在生成' : '正在校验') + '第 ' + r.rowNo + ' 行（' + (i + 1) + '/' + targets.length + '）'
        await action(run, batch, r.id)
      }
    } finally { if (token === revision) await reload(run, batch, token) }
  })
}

function mutate(action) {
  perform(async (run, batch, token) => {
    await action(run, batch)
    if (token !== revision) return
    editor.value = null
    await reload(run, batch, token)
  })
}

function allow() {
  const list = chosen.value
  if (!window.confirm('授权人：' + reviewer.value + '。确认授权第 ' + list.map(r => r.rowNo).join('、') + ' 行，共 ' + list.length + ' 行？')) return
  mutate((run, batch) => api.authorize(run, batch, reviewer.value, Object.fromEntries(list.map(r => [r.id, r.generatedText]))))
}

function openRow(r) {
  editor.value = editor.value?.id === r.id ? null : r
  draft.value = r.generatedText || ''
}

function changePage(n) { page.value = n; editor.value = null }
</script>

<template>
  <div>
    <div class="title"><h1>文案填报</h1></div>
    <section class="card box">
      <p v-if="!runId">请先在右上角新建任务，或打开已有任务。</p>
      <fieldset :disabled="busy || !runId">
        <div class="row wrap">
          <label>Excel 样表<input ref="fileInput" type="file" accept=".xlsx" @change="file = $event.target.files[0]"></label>
          <label>来源及使用授权<input v-model.trim="source" maxlength="500" placeholder="例如：小组提供，限课程作业"></label>
          <button :disabled="!file || !source" @click="upload">导入 Excel</button>
        </div>
        <div class="row wrap">
          <label>当前批次<select :value="batchId" :disabled="!batches.length" @change="switchBatch">
            <option v-if="!batches.length" value="">暂无批次</option>
            <option v-for="b in batches" :key="b.id" :value="b.id">#{{ b.id }} · {{ b.sourceRef }}</option>
          </select></label>
          <button @click="loadBatches">刷新</button>
          <RouterLink v-if="batchId" :to="{ path: '/test-form', query: { runId, batchId } }" target="_blank">打开测试表单 ↗</RouterLink>
        </div>
        <div class="row wrap">
          <button :disabled="!count(generatable)" @click="processRows(true)">批量生成</button>
          <button :disabled="!count(checkable)" @click="processRows(false)">校验文案</button>
          <label>授权人<input v-model.trim="reviewer" maxlength="100"></label>
          <button :disabled="!selected.length || !reviewer" @click="allow">人工授权（{{ selected.length }}）</button>
          <button class="primary" :disabled="!pending" @click="mutate((run, batch) => api.submitBatch(run, batch, false))">自动填报（{{ pending }}）</button>
          <button :disabled="!failed" @click="mutate((run, batch) => api.submitBatch(run, batch, true))">重试失败行（{{ failed }}）</button>
        </div>
      </fieldset>
      <div v-if="busy" role="status">{{ progress || '处理中…' }}</div>
      <div v-if="error" class="error" role="alert">{{ error }}</div>
    </section>
    <section class="card box">
      <div class="row wrap totals">
        <strong>总行数 {{ rows.length }}</strong><span>通过 {{ count(r => r.checkState === 'PASS') }}</span>
        <span>待补充 {{ count(r => r.checkState === 'NEED_INFO') }}</span><span>已授权 {{ count(authorized) }}</span>
        <span>提交成功 {{ count(r => r.submitState === 'SUCCESS') }}</span><span>提交失败 {{ failed }}</span>
      </div>
      <p v-if="rows.length">目标 50–65 字。{{ rows[0].countRule }}。点击原行号可核对、编辑文案。</p>
      <div v-if="rows.length" class="scroll">
        <table><thead><tr><th>选择</th><th>原行</th><th>面料特点</th><th>生成文案</th><th>字数</th><th>校验</th><th>授权人</th><th>提交 / 回执</th></tr></thead>
          <tbody><template v-for="r in visible" :key="r.id">
            <tr>
              <td><input v-model="selected" type="checkbox" :aria-label="'选择第 ' + r.rowNo + ' 行'" :value="r.id" :disabled="busy || r.checkState !== 'PASS' || authorized(r)"></td>
              <td><button :disabled="busy" :aria-expanded="editor?.id === r.id" @click="openRow(r)">{{ r.rowNo }}</button></td>
              <td>{{ r.originalText }}</td><td class="copy">{{ r.generatedText || '—' }}</td><td>{{ r.charCount ?? '—' }}</td>
              <td>{{ labels[r.checkState] }}<small>{{ r.checkNote }}</small></td>
              <td>{{ r.authorizedBy || '—' }}<small>{{ r.authorizedAt?.replace('T', ' ') }}</small></td>
              <td>{{ labels[r.submitState] }} <b v-if="r.receiptId">#{{ r.receiptId }}</b><small>{{ r.failureReason }}</small></td>
            </tr>
            <tr v-if="editor?.id === r.id"><td colspan="8">
              <strong>原行 {{ r.rowNo }} · 记录 ID {{ r.id }}</strong><p>{{ r.originalText }}</p>
              <label>候选文案<textarea v-model="draft" rows="3" maxlength="4000" :disabled="busy || r.submitState === 'SUCCESS' || r.checkState === 'NEED_INFO'"></textarea></label>
              <button :disabled="busy || !draft.trim() || draft.trim() === r.generatedText || r.submitState === 'SUCCESS' || r.checkState === 'NEED_INFO'"
                @click="mutate((run, batch) => api.editRow(run, batch, r.id, draft, r.generatedText))">保存并重新待审</button>
            </td></tr>
          </template></tbody>
        </table>
      </div>
      <p v-else class="empty">暂无面料记录</p>
      <div v-if="pages > 1" class="row pager"><button :disabled="busy || page <= 1" @click="changePage(page - 1)">上一页</button>
        <span>{{ page }} / {{ pages }}</span><button :disabled="busy || page >= pages" @click="changePage(page + 1)">下一页</button></div>
    </section>
  </div>
</template>

<style scoped>
fieldset { border: 0; padding: 0; margin: 0; min-width: 0; display: grid; gap: 14px; }
section + section { margin-top: 16px; }
label { display: grid; gap: 4px; max-width: 100%; }
select { border: 1px solid var(--border); padding: 8px; border-radius: 6px; max-width: 100%; }
input[type=file] { max-width: 100%; }
a { color: var(--blue); }
.totals { margin-bottom: 12px; }
td { vertical-align: top; white-space: normal; }
td small { display: block; min-width: 6em; }
.copy { min-width: 13em; }
.pager { justify-content: flex-end; margin-top: 12px; }
</style>
