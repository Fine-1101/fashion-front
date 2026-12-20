<script setup>
import { Inbox } from 'lucide-vue-next'
</script>

<template>
  <div class="standalone">
    <div class="row title"><h1>商品文案测试页</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>仅供课程自动填报测试。</p>
      <input disabled placeholder="原行编号"><textarea disabled placeholder="商品文案"></textarea>
      <div class="row wrap">
        <button disabled>提交</button>
      </div>
      <div class="scroll">
        <table><thead><tr><th>原行编号</th><th>文案</th><th>回执</th></tr></thead>
        </table>
      </div>
      <div class="empty"><Inbox />业务接口待接入</div>
    </section>
  </div>
</template>
