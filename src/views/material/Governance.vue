<script setup>
import { inject, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { materials } from '../../api/material.js'
const props = defineProps({ run: Object })
const list = ref({records:[]})
const {checked,submit,busy} = inject('workbench')
const rows = ref([])
const page = ref(1)
async function load(n) {
  if (!props.run) return
  try {
    list.value = await materials(props.run.runId,n)
    page.value = n
  } catch (e) { ElMessage.error(e.message) }
}
watch(() => props.run, () => load(1), {immediate:true})
async function index() {
  rows.value = await submit('W02') || []
}
</script>
<template>
  <section class="card box">
    <div class="row"><h2>治理与建库</h2><span class="tag">W02</span></div>
    <p>选择已导入且允许发送给模型的资料。同编号新版建库后会停用旧版片段。</p>
    <div v-for="m in list.records" :key="m.materialId">
      <label><input type="checkbox" v-model="checked" :value="m.materialId" :disabled="m.importState!=='SUCCESS'">
        {{ m.code }} · {{ m.title }} · {{ m.revision }} · {{ m.accessScope }}</label>
    </div>
    <div class="row">
      <button v-if="page>1" @click="load(page-1)">上一页</button>
      <button v-if="page*20<list.total" @click="load(page+1)">下一页</button>
      <button class="primary" :disabled="busy || !checked.length" @click="index">{{ busy?'正在建库…':'治理与建库' }}</button>
    </div>
    <div class="scroll"><table>
      <thead><tr><th>片段与出处</th><th>原文</th><th>治理后</th><th>索引</th></tr></thead>
      <tbody><tr v-for="r in rows" :key="r.chunkId">
        <td>#{{ r.chunkId }} · {{ r.revision }} · {{ r.locator }}<details><summary>元数据</summary>{{ r.metadata }}</details></td>
        <td>{{ r.original }}</td><td>{{ r.cleanedText }}</td><td>{{ r.indexState }}</td>
      </tr></tbody>
    </table></div>
  </section>
</template>
<style scoped>
input {width:auto}
td {white-space:normal;overflow-wrap:anywhere}
</style>
