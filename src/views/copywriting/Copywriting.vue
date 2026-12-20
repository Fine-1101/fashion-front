<script setup>
import { Inbox } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <div>
    <div class="row title"><h1>文案填报</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>读取 Sheet1 的面料特点，校验 50–65 字目标和事实依据。仅提交已授权的合规行。</p>
      <div class="row wrap">
        <button disabled>导入 Excel</button>
        <button disabled>批量生成</button>
        <button disabled>校验文案</button>
        <button disabled>人工授权</button>
        <button disabled>自动填报</button>
        <button disabled>重试失败行</button>
      </div>
      <div class="scroll">
        <table><thead><tr><th>行号</th><th>原始面料</th><th>生成文案</th><th>字数</th><th>校验</th><th>授权</th><th>提交状态</th><th>回执</th></tr></thead>
        </table>
      </div>
      <div class="empty"><Inbox />业务接口待接入</div>
    </section>
  </div>
</template>
