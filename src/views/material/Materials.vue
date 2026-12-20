<script setup>
import { reactive, ref, watch } from 'vue'
import { ElDrawer, ElMessage } from 'element-plus'
import { FileText, FolderOpen, Plus, RefreshCw, Upload, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { register, materials, detail } from '../../api/material.js'
const props = defineProps({run: Object})
const fields = [
  ['code','资料编号','例如 E-01'],['revision','来源版本','例如 v1'],
  ['title','资料标题','例如 商品选图规则'],['sourceType','来源类别','业务规则、访谈或工单'],
  ['sourceRef','来源位置','文件名、页码或访谈编号'],['sourceDate','来源日期',''],
  ['ownerName','责任人','填写资料负责人'],['accessScope','使用权限','例如 仅限课程使用'],
]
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
    await register(props.run.runId,form)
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
        <div class="row tabs"><button type="button" class="chosen">文本录入</button><button type="button" disabled><Upload />文件上传 · 待接入</button></div>
        <fieldset :disabled="!run || saving">
          <label v-for="[key,label,hint] in fields" :key="key">{{ label }}
            <input v-model.trim="form[key]" :type="key === 'sourceDate' ? 'date':'text'" :placeholder="hint" required>
          </label>
          <label class="wide">资料原文<textarea v-model="form.rawText" placeholder="粘贴客户需求、访谈原话或业务规则…" required rows="4"></textarea></label>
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
            <td>{{ m.code }}</td><td><button class="link" @click="open(m.materialId)">{{ m.title }}</button></td>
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
      <div class="row foot box"><small>资料解析与建库待接入</small><div class="spacer"></div><button disabled>导入资料</button></div>
    </section>
    <ElDrawer :model-value="!!selected" title="资料详情" size="min(500px, 96vw)" @close="selected=null">
      <article v-if="selected">
        <p v-for="[k,label] in fields" :key="k">{{ label }}　<strong>{{ selected[k] }}</strong></p>
        <p v-if="selected.simulationBasis">构造依据　{{ selected.simulationBasis }}</p>
        <h3>资料原文</h3><pre>{{ selected.rawText }}</pre>
      </article>
    </ElDrawer>
  </div>
</template>
