<script setup>
import { Inbox } from 'lucide-vue-next'
import { ref } from 'vue'
const tab = ref(0)
defineProps({ run: Object })
const tabs = ['需求', '测试用例', '来源片段']
</script>

<template>
  <div>
    <div class="row title"><h1>双向追踪</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>从原文、需求或测试回查同一版本的关联记录。</p>
      <div class="row tabs">
        <button v-for="(label,i) in tabs" :key="label" :class="{chosen:i===tab}" @click="tab=i">{{ label }}</button>
      </div>
      <div class="row wrap">
        <input disabled :placeholder="'选择'+tabs[tab]">
        <button disabled>查询关联</button>
      </div>
      <div class="scroll">
        <table><thead><tr><th>来源</th><th>需求编号</th><th>文档章节</th><th>验收标准</th><th>测试用例</th><th>实测结果</th></tr></thead>
        </table>
      </div>
      <div class="empty"><Inbox />业务接口待接入</div>
    </section>
  </div>
</template>
