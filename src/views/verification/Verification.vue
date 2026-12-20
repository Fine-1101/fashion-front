<script setup>
import { Inbox } from 'lucide-vue-next'
import { ref } from 'vue'
const tab = ref(0)
defineProps({ run: Object })
const tabs = ['验证记录', '反馈与回归', '同样本对照']
const headings = ['验证方式 用例 输入 预期 实测 判定', '反馈 事实 假设 影响范围 版本 回归结果', '样本 轮次 人工参照 DIRECT RAG 耗时']
</script>

<template>
  <div>
    <div class="row title"><h1>验证评估</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>查看验证证据，跟踪需求变更和对照实验。</p>
      <div class="row tabs">
        <button v-for="(label,i) in tabs" :key="label" :class="{chosen:i===tab}" @click="tab=i">{{ label }}</button>
      </div>
      <div class="row wrap">
        <button disabled>{{ ['登记实测','提交反馈','运行对照'][tab] }}</button>
      </div>
      <div class="scroll">
        <table><thead><tr><th v-for="c in headings[tab].split(' ')" :key="c">{{ c }}</th></tr></thead>
        </table>
      </div>
      <div class="empty"><Inbox />业务接口待接入</div>
    </section>
  </div>
</template>
