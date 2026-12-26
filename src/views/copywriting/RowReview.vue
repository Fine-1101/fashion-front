<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({ row: { type: Object, required: true }, busy: Boolean })
const emit = defineEmits(['save', 'supplement', 'check', 'generate', 'revise', 'close'])
const draft = ref('')
const facts = ref('')
const source = ref('')
watch(() => props.row, row => {
  draft.value = row.generatedText || ''
  facts.value = row.supplement?.facts || ''
  source.value = row.supplement?.source || ''
}, { immediate: true })
const length = computed(() => Array.from(draft.value.replace(/\s/gu, '')).length)
const changed = computed(() => draft.value.trim() !== (props.row.generatedText || ''))
function revise() {
  emit('revise', text => { draft.value = text })
}
function save() {
  if (props.row.authorizedAt && !window.confirm('保存修改将撤销本行授权，需要重新校验。确认保存？')) return
  emit('save', draft.value)
}
</script>

<template>
  <div class="review">
    <div class="row wrap">
      <strong>Excel 第 {{ row.rowNo }} 行</strong>
      <small>记录 ID {{ row.id }}</small>
      <div class="spacer"></div>
      <button class="link" :disabled="busy" @click="emit('close')">收起</button>
    </div>
    <div class="compare">
      <div>
        <strong>原始面料</strong>
        <p>{{ row.originalText || '原列为空' }}</p>
        <template v-if="row.supplement">
          <strong>客户补充 · {{ row.supplement.source }}</strong>
          <p>{{ row.supplement.facts }}</p>
        </template>
        <strong>核验依据</strong>
        <p>{{ row.checkNote || '等待校验' }}</p>
        <template v-if="row.authorizedAt">
          <strong>人工授权</strong>
          <p>{{ row.authorizedBy }} · {{ row.authorizedAt.replace('T', ' ') }}</p>
        </template>
      </div>
      <div v-if="row.receiptId">
        <strong>回执 #{{ row.receiptId }} · 实际提交文案</strong>
        <p>{{ row.submittedText }}</p>
        <small>提交时间 {{ row.submittedAt?.replace('T', ' ') }}</small>
      </div>
      <fieldset v-else-if="row.checkState === 'NEED_INFO'" :disabled="busy">
        <template v-if="row.supplementAvailable">
          <label>补充面料事实<textarea v-model.trim="facts" maxlength="1000" rows="3" placeholder="仅填写客户已确认的面料特点、结构、成分或参数"></textarea></label>
          <label>补充资料来源<input v-model.trim="source" maxlength="500" placeholder="如客户确认单及日期"></label>
          <button :disabled="!facts || !source" @click="emit('supplement', facts, source)">保存补充资料</button>
        </template>
        <p v-else>请先执行后端 sql/changes/copywriting 目录中的补充资料脚本，或补齐 Excel 后重新导入。</p>
      </fieldset>
      <fieldset v-else :disabled="busy">
        <label>候选文案<textarea v-model="draft" rows="4" maxlength="4000"></textarea></label>
        <div class="row wrap">
          <strong :class="{ warning: length < 50 || length > 65 }">{{ length }} 字 / 目标 50–65 字</strong>
          <div class="spacer"></div>
          <button v-if="!row.generatedText && !draft.trim()" class="primary" @click="emit('generate')">生成本行</button>
          <button v-if="row.checkState === 'FAIL' && row.generatedText && !changed" @click="revise">按意见改写</button>
          <button v-if="changed" @click="draft = row.generatedText || ''">还原</button>
          <button v-if="changed" class="primary" :disabled="!draft.trim()" @click="save">保存并重新待审</button>
          <button v-else-if="row.generatedText && !row.authorizedAt" class="primary" @click="emit('check')">校验本行</button>
        </div>
        <small v-if="changed">保存后清除旧校验结果和授权，可单独校验这一行。</small>
      </fieldset>
    </div>
  </div>
</template>

<style scoped>
.review { background: #f7faff; border-left: 3px solid var(--blue); padding: 14px 18px; }
.compare { display: grid; grid-template-columns: 2fr 3fr; gap: 22px; margin-top: 14px; }
fieldset { grid-template-columns: minmax(0,1fr); min-width: 0; align-content: start; }
fieldset button { justify-self: start; }
p { white-space: pre-wrap; color: #42546a; margin: 2px 0 10px; }
.warning { color: #a34c0c; }
@media (max-width: 760px) { .compare { grid-template-columns: 1fr; gap: 4px; } }
</style>
