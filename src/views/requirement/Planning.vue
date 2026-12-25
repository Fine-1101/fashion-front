<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { ListOrdered, Inbox, Lock } from 'lucide-vue-next'
import { useRequirementFlow } from './useRequirementFlow.js'
import { useVersions } from './useVersions.js'
import VersionBar from './VersionBar.vue'
import { updateScope } from '../../api/requirement.js'
import { kindText, str } from './requirementKit.js'

const props = defineProps({ run: Object })
const flow = useRequirementFlow(props)
const versions = useVersions(() => flow.runId.value)
const scopeDraft = ref('')
const savingScope = ref(false)

const rows = computed(() => flow.version.value?.requirements || [])
const editable = computed(() => ['DRAFT', 'RETURNED'].includes(flow.version.value?.state || ''))
const groups = computed(() => {
  const order = ['MUST', 'SHOULD', 'COULD', 'WONT']
  return order.map(p => ({
    priority: p,
    label: { MUST: '首版必做（MUST）', SHOULD: '首版增强（SHOULD）', COULD: '延后（COULD）', WONT: '首版外（WONT）' }[p],
    items: rows.value.filter(r => (r.priority || '') === p),
  })).concat([{ priority: '', label: '尚未排序', items: rows.value.filter(r => !['MUST', 'SHOULD', 'COULD', 'WONT'].includes(r.priority || '')) }])
    .filter(g => g.items.length)
})

async function plan() {
  const data = await flow.execute('W06')
  if (data) { scopeDraft.value = ''; await versions.load() }
}
async function saveScope() {
  if (!flow.version.value || !scopeDraft.value.trim()) { ElMessage.warning('请填写范围与取舍说明'); return }
  savingScope.value = true
  try {
    await updateScope(flow.version.value.versionId, scopeDraft.value)
    ElMessage.success('范围与取舍说明已保存')
    scopeDraft.value = ''
    await flow.refresh()
  } catch (e) { ElMessage.error(e.message) }
  finally { savingScope.value = false }
}
</script>

<template>
  <section class="card box">
    <div class="row">
      <h2>排序与规划</h2><span class="tag">W06</span>
      <div class="spacer"></div>
      <button class="primary" :disabled="!run || flow.busy.value" @click="plan">
        <ListOrdered />{{ flow.busy.value ? '排序中…' : '排序与规划' }}
      </button>
    </div>
    <p>使用 MoSCoW（MUST/SHOULD/COULD/WONT）结合输入依据、依赖、资源与风险确定首版范围，逐条给出取舍理由。</p>
    <VersionBar :version="flow.version.value" :versions="versions.list.value" @select="flow.selectVersion" />
    <div v-if="flow.error.value" class="error">{{ flow.error.value }}</div>
    <div v-if="!flow.version.value" class="empty"><Inbox /><strong>尚无草稿版本</strong>先完成 W04 抽取与建模</div>
    <template v-else>
      <div class="scope">
        <h4>首版范围与取舍依据</h4>
        <p v-if="flow.version.value.scopeNote">{{ flow.version.value.scopeNote }}</p>
        <p v-else class="muted">尚未排序：点击「排序与规划」生成首版范围建议</p>
        <template v-if="editable">
          <div class="row wrap">
            <input v-model.trim="scopeDraft" class="scope-input" aria-label="修订的范围与取舍说明" placeholder="人工修订首版范围与取舍说明">
            <button :disabled="savingScope || !scopeDraft.trim()" @click="saveScope">{{ savingScope ? '保存中…' : '保存范围说明' }}</button>
          </div>
        </template>
      </div>
      <div v-if="!rows.length" class="empty"><Inbox /><strong>当前版本没有需求</strong></div>
      <div v-else-if="!rows.some(r => r.priority)" class="empty"><Inbox /><strong>尚未排序</strong>点击「排序与规划」让模型给出优先级</div>
      <div v-else class="plan">
        <section v-for="g in groups" :key="g.label" class="group">
          <h3>{{ g.label }} <span class="tag">{{ g.items.length }}</span></h3>
          <table>
            <thead><tr><th>编号</th><th>类型</th><th>需求</th><th>优先级</th><th>排序理由 / 取舍依据</th></tr></thead>
            <tbody>
              <tr v-for="r in g.items" :key="r.requirementId">
                <td>{{ r.code }}</td>
                <td>{{ kindText[r.kind] || r.kind }}</td>
                <td>{{ r.description }}</td>
                <td><span class="tag" :class="'prio-' + (r.priority || 'none').toLowerCase()">{{ r.priority || '—' }}</span></td>
                <td>{{ r.priorityReason || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
      <p class="muted"><Lock /> 批准后的版本冻结，不能重新排序；修改需要通过 W07 或反馈建立新版本。</p>
    </template>
  </section>
</template>

<style scoped>
h4 { margin: 0 0 6px; font-size: 13px; color: #475569; }
.scope { border: 1px solid var(--border); border-radius: 10px; padding: 14px; margin-bottom: 16px; }
.scope-input { flex: 1; min-width: 240px; margin: 0; }
.group { margin-top: 18px; }
.group h3 { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 15px; }
.group table { width: 100%; }
.muted { display: flex; align-items: center; gap: 6px; margin-top: 14px; }
.muted svg { width: 15px; height: 15px; }
.prio-must { background: #e7f6ee; color: #067647; }
.prio-wont { background: #f1f4f8; color: #64748b; }
select { height: 34px; margin: 0; width: auto; }
</style>
