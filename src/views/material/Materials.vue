<script setup>
import { inject, reactive, ref, watch } from 'vue'
import { ElDrawer, ElMessage } from 'element-plus'
import { FileText, FolderOpen, Plus, RefreshCw, Upload, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { register, materials, detail, upload, withdraw } from '../../api/material.js'
const props = defineProps({run: Object})
const fields = [
  ['code','资料编号','例如 E-01'],['revision','来源版本','例如 v1'],
  ['title','资料标题','例如 商品选图规则'],['sourceType','来源类别','业务规则、访谈或工单'],
  ['sourceRef','来源位置','文件名、页码或访谈编号'],['sourceDate','来源日期',''],
  ['ownerName','责任人','填写资料负责人'],['accessScope','使用权限','公开、仅限课程使用、允许模型使用或禁止使用'],
]
const fileMode = ref(false)
const file = ref(null)
const {checked,submit,busy} = inject('workbench')
const results = ref([])
async function parse() {
  results.value = await submit('W01') || []
}
async function deactivate() {
  try {
    await withdraw(props.run.runId,selected.value.materialId)
    ElMessage.success('已停用该资料的片段')
  } catch (e) { ElMessage.error(e.message) }
}
const form = reactive({})
const list = ref({records:[],total:0})
const page = ref(1)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const selected = ref(null)

async function loadPage(n) {
  if (!props.run) return
  loading.value = true
  error.value = ''
  try {
    list.value = await materials(props.run.runId,n)
    page.value = n
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}
watch(() => props.run, () => loadPage(1), { immediate:true })
async function save() {
  saving.value = true
  try {
    if (fileMode.value) {
      const body = new FormData()
      for (const [key,value] of Object.entries(form)) if (key !== 'rawText') body.append(key,value)
      body.append('file',file.value.files[0])
      await upload(props.run.runId,body)
      file.value.value = ''
    } else await register(props.run.runId,form)
    ElMessage.success('已登记，等待导入解析')
    Object.keys(form).forEach(k => delete form[k])
    await loadPage(1)
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
async function open(id) {
  try { selected.value = await detail(props.run.runId,id) }
  catch (e) { ElMessage.error(e.message) }
}
</script>
<template>
  <div class="columns">
    <section class="card">
      <div class="bar"><FileText /><h2>导入资料</h2><div class="spacer"></div><span class="tag">W01</span></div>
      <form @submit.prevent="save">
        <div class="row tabs"><button type="button" @click="fileMode=false" :class="{chosen:!fileMode}">文本录入</button><button type="button" @click="fileMode=true" :class="{chosen:fileMode}"><Upload />文件上传</button></div>
        <fieldset :disabled="!run || saving">
          <label v-for="[key,label,hint] in fields" :key="key">{{ label }}
            <input v-model.trim="form[key]" :type="key === 'sourceDate' ? 'date':'text'" :placeholder="hint" required>
          </label>
          <label v-if="fileMode" class="wide">资料文件<input type="file" ref="file" accept=".txt,.md,.jsonl,.xlsx,.pdf" required></label>
          <label v-else class="wide">资料原文<textarea v-model="form.rawText" placeholder="粘贴客户需求、访谈原话或业务规则…" required rows="4"></textarea></label>
          <details class="wide"><summary>仿真资料构造依据（选填）</summary>
            <input aria-label="仿真资料构造依据" v-model.trim="form.simulationBasis" placeholder="使用仿真资料时请注明依据">
          </details>
        </fieldset>
        <div class="row foot">
          <small>{{ run ? '登记后可在清单中回查原文' : '请先点击右上角「新建任务」' }}</small>
          <div class="spacer"></div>
          <button class="primary" :disabled="!run || saving || loading"><Plus />{{ saving ? '登记中' : '登记资料' }}</button>
        </div>
      </form>
    </section>
    <section class="card">
      <div class="bar"><FolderOpen /><h2>资料清单</h2><span class="count">{{ list.total }}</span><div class="spacer"></div>
        <button class="plain" aria-label="刷新资料" :disabled="!run || loading" @click="loadPage(page)"><RefreshCw /></button>
      </div>
      <div class="scroll">
        <table><thead><tr><th>编号</th><th>资料标题</th><th>版本</th><th>状态</th></tr></thead>
          <tbody><tr v-for="m in list.records" :key="m.materialId">
            <td><input type="checkbox" style="width:auto" v-model="checked" :value="m.materialId"> {{ m.code }}</td><td><button class="link" @click="open(m.materialId)">{{ m.title }}</button></td>
            <td>{{ m.revision }}</td><td>{{ {PENDING:'待解析',SUCCESS:'已导入',FAILED:'失败'}[m.importState] }}</td>
          </tr></tbody>
        </table>
      </div>
      <div v-if="error" class="error">{{ error }} <button @click="loadPage(page)">重试</button></div>
      <div v-else-if="loading" class="empty">加载中…</div>
      <div v-else-if="!list.total" class="empty"><FolderOpen /><strong>暂无资料</strong>登记后的资料将在这里显示</div>
      <div class="row pager" v-if="list.total>20">
        <button aria-label="上一页" :disabled="loading || page === 1" @click="loadPage(page-1)"><ChevronLeft /></button>
        第 {{ page }} 页
        <button aria-label="下一页" :disabled="loading || page*20 >= list.total" @click="loadPage(page+1)"><ChevronRight /></button>
      </div>
      <div class="row foot box"><small>已选 {{ checked.length }} 份</small><div class="spacer"></div><button :disabled="!checked.length || saving || busy" @click="parse">导入资料</button></div>
      <p class="box" v-for="r in results" :key="r.materialId">{{ r.code }} · {{ r.sourceRef }} · {{ r.failureReason || r.count+' 条' }}</p>
    </section>
    <ElDrawer :model-value="!!selected" title="资料详情" size="min(500px, 96vw)" @close="selected=null">
      <article v-if="selected">
        <p v-for="[k,label] in fields" :key="k">{{ label }}　<strong>{{ selected[k] }}</strong></p>
        <p v-if="selected.simulationBasis">构造依据　{{ selected.simulationBasis }}</p>
        <button @click="deactivate">停用检索片段</button><h3>资料原文</h3><pre>{{ selected.rawText }}</pre>
      </article>
    </ElDrawer>
  </div>
</template>
