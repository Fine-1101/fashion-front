<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { submitForm } from '../../api/copywriting.js'

const route = useRoute()
const rowId = ref('')
const text = ref('')
const busy = ref(false)
const receipt = ref('')
const error = ref('')
const validId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value)
const ready = computed(() => validId(route.query.runId) && validId(route.query.batchId))
watch([rowId, text, () => route.fullPath], () => { receipt.value = ''; error.value = '' })

async function submit() {
  error.value = ''
  receipt.value = ''
  busy.value = true
  try {
    const result = await submitForm(route.query.runId, route.query.batchId, rowId.value, text.value)
    receipt.value = result.receiptId
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <div class="standalone">
    <div class="title"><h1>商品文案测试页</h1></div>
    <form class="card box" @submit.prevent="submit">
      <p>{{ ready ? '任务 #' + route.query.runId + ' · 批次 #' + route.query.batchId : '请从文案填报页选择批次，再打开测试表单。' }}</p>
      <fieldset :disabled="!ready || busy">
        <label>原行编号<input v-model.trim="rowId" required pattern="[1-9][0-9]*" inputmode="numeric" placeholder="填写行记录 ID"></label>
        <label>商品文案<textarea v-model="text" required rows="4" maxlength="4000"></textarea></label>
        <button class="primary" type="submit">{{ busy ? '提交中' : '提交' }}</button>
      </fieldset>
      <p v-if="receipt" role="status" :data-receipt-id="receipt">提交成功，回执 #{{ receipt }}</p>
      <p v-if="error" class="error" role="alert" data-submit-error>{{ error }}</p>
    </form>
  </div>
</template>

<style scoped>
fieldset { border: 0; padding: 0; display: grid; gap: 14px; }
label { display: grid; gap: 4px; }
button { justify-self: start; }
</style>
