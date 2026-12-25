<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Sparkles, Inbox } from 'lucide-vue-next'
import { useRequirementFlow } from './useRequirementFlow.js'
import { useVersions } from './useVersions.js'
import VersionBar from './VersionBar.vue'
import { kindText, sourceText, qualityText, reviewStateText, str } from './requirementKit.js'

const props = defineProps({ run: Object })
const flow = useRequirementFlow(props)
const versions = useVersions(() => flow.runId.value)
const tab = ref('table')
const selected = ref(null)
const question = ref('')

const rows = computed(() => flow.version.value?.requirements || [])
const relations = computed(() => {
  const v = flow.version.value
  if (!v) return []
  const byId = new Map(v.requirements.map(r => [str(r.requirementId), r.code]))
  return (v.relations || []).map(r => ({ ...r, from: byId.get(str(r.fromId)) || '#' + r.fromId, to: byId.get(str(r.toId)) || '#' + r.toId }))
})

async function extract() {
  const data = await flow.execute('W04', { question: question.value })
  if (data) { selected.value = null; await versions.load(); await flow.refresh() }
}
function open(row) { selected.value = selected.value && str(selected.value.requirementId) === str(row.requirementId) ? null : row }
</script>

<template>
  <section class="card box">
    <div class="row">
      <h2>抽取与建模</h2><span class="tag">W04</span>
      <div class="spacer"></div>
      <button class="primary" :disabled="!run || flow.busy.value" @click="extract">
        <Sparkles />{{ flow.busy.value ? '抽取中…' : '抽取与建模' }}
      </button>
    </div>
    <p>由大模型从 W03 证据片段中抽取角色、目标、场景、功能、质量要求、业务约束及关系。重复执行会沿用当前草稿版本并整体重写，不会另建版本。</p>
    <form class="row wrap" @submit.prevent="extract">
      <input v-model.trim="question" aria-label="抽取关注点" placeholder="可选：本次抽取的关注点（传入模型）" :disabled="!run">
      <button type="submit" :disabled="!run || flow.busy.value">带关注点重新抽取</button>
    </form>
    <VersionBar :version="flow.version.value" :versions="versions.list.value" @select="flow.selectVersion" />
    <div v-if="flow.error.value" class="error">{{ flow.error.value }}</div>

    <template v-if="flow.version.value">
      <div class="row tabs">
        <button :class="{ chosen: tab === 'table' }" @click="tab = 'table'">需求表（{{ rows.length }}）</button>
        <button :class="{ chosen: tab === 'flow' }" @click="tab = 'flow'">用例 / 关系（{{ relations.length }}）</button>
        <button :class="{ chosen: tab === 'issues' }" @click="tab = 'issues'">待澄清问题（{{ (flow.version.value.issues || []).length }}）</button>
      </div>
      <div v-if="!rows.length" class="empty"><Inbox /><strong>尚未抽取到需求</strong>点击「抽取与建模」开始</div>

      <template v-else-if="tab === 'table'">
        <div class="scroll">
          <table>
            <thead><tr><th>编号</th><th>类型</th><th>角色</th><th>需求描述</th><th>原话（来源）</th><th>模型解释</th><th>确认状态</th></tr></thead>
            <tbody>
              <tr v-for="r in rows" :key="r.requirementId" :class="{ picked: selected && str(selected.requirementId) === str(r.requirementId) }">
                <td><button class="link" @click="open(r)">{{ r.code }}</button></td>
                <td>{{ kindText[r.kind] || r.kind }}</td>
                <td>{{ r.actor }}</td>
                <td>{{ r.description }}</td>
                <td class="quote">{{ sourceText(r.sources) }}</td>
                <td>{{ r.modelExplanation || '—' }}</td>
                <td><span class="tag" :class="'state-' + r.reviewState.toLowerCase()">{{ reviewStateText[r.reviewState] || r.reviewState }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <article v-if="selected" class="detail">
          <div class="row"><h3>{{ selected.code }} · {{ kindText[selected.kind] || selected.kind }}</h3><div class="spacer"></div>
            <button class="link" @click="selected = null">收起</button></div>
          <div class="columns">
            <div>
              <h4>原话</h4>
              <p v-for="s in selected.sources" :key="s.chunkId">「{{ s.quoteText }}」<small>片段 #{{ s.chunkId }} · {{ s.locator }}</small></p>
              <p v-if="!selected.sources?.length" class="muted">无来源</p>
              <h4>模型解释</h4><p>{{ selected.modelExplanation || '—' }}</p>
              <h4>目标 / 场景</h4><p>{{ selected.goal || '—' }} / {{ selected.scenario || '—' }}</p>
              <h4>业务约束</h4><p>{{ selected.constraintsText || '—' }}</p>
              <h4>影响范围 / 验收条件</h4><p>{{ selected.impact || '—' }} / {{ selected.acceptance || '—' }}</p>
            </div>
            <div>
              <h4>主流程与异常</h4>
              <template v-if="selected.flowJson">
                <p v-for="(items, key) in selected.flowJson" :key="key"><strong>{{ { main: '主流程', exceptions: '异常', alternatives: '备选' }[key] || key }}：</strong>{{ Array.isArray(items) ? items.join(' → ') : items }}</p>
              </template>
              <p v-else class="muted">—</p>
              <h4>质量属性</h4>
              <p v-if="selected.qualityJson">{{ qualityText(selected.qualityJson) }}</p>
              <p v-else class="muted">—</p>
              <h4>确认状态</h4><p>{{ reviewStateText[selected.reviewState] || selected.reviewState }}</p>
              <h4>来源</h4>
              <p v-for="s in selected.sources" :key="'c' + s.chunkId">片段 #{{ s.chunkId }} · {{ s.locator }}</p>
            </div>
          </div>
        </article>
      </template>

      <template v-else-if="tab === 'flow'">
        <div class="scroll">
          <table>
            <thead><tr><th>起点</th><th>关系</th><th>终点</th></tr></thead>
            <tbody>
              <tr v-for="(rel, i) in relations" :key="i"><td>{{ rel.from }}</td><td>{{ rel.relationType }}</td><td>{{ rel.to }}</td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="!relations.length" class="empty"><Inbox /><strong>暂无关系</strong>模型未给出需求之间的依赖或约束</div>
        <p>功能需求的主流程与异常见上方需求表详情；质量需求的条件、指标、阈值、测法见详情中的「质量属性」。</p>
      </template>

      <template v-else>
        <div class="scroll">
          <table>
            <thead><tr><th>类型</th><th>问题</th><th>受影响需求</th><th>状态</th></tr></thead>
            <tbody>
              <tr v-for="i in flow.version.value.issues" :key="i.issueId">
                <td>{{ i.issueType }}</td><td>{{ i.description }}</td>
                <td>{{ (i.requirementIds || []).length }} 条</td><td>{{ i.state }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
    <p v-else class="muted">尚无草稿版本。执行 W04 后在这里查看需求表、用例或流程图与澄清问题。</p>
  </section>
</template>

<style scoped>
h3 { margin: 0; } h4 { margin: 12px 0 4px; font-size: 13px; color: #475569; }
select { height: 34px; margin: 0; width: auto; }
.quote { color: #475569; }
.detail { margin-top: 16px; border-top: 1px solid var(--border); padding-top: 12px; }
.picked { background: #f6f9ff; }
td { vertical-align: top; }
</style>
