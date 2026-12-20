<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElDrawer, ElMessage } from 'element-plus'
import { Layers, PanelsTopLeft, FilePenLine, Images, Files, GitFork, ChartNoAxesCombined, Radio, Plus, Menu, CircleHelp } from 'lucide-vue-next'
import { createRun, getRun } from './api/workflow.js'
import ModelLog from './views/ai/ModelLog.vue'

const groups = [
  ['工作空间', [['workbench','分析工作台',PanelsTopLeft]]],
  ['业务样例', [['copywriting','文案填报',FilePenLine],['images','图片处理',Images]]],
  ['成果与验证', [['documents','成果中心',Files],['trace','双向追踪',GitFork],['verification','验证评估',ChartNoAxesCombined]]],
]
const route = useRoute()
const router = useRouter()
const run = ref(null)
const busy = ref(false)
const menu = ref(false)
const panel = ref('')
const failure = ref('')

async function restore(id) {
  run.value = null
  failure.value = ''
  if (!id) return
  try {
    const result = await getRun(id)
    if (route.query.runId === id) run.value = result
  } catch (error) {
    if (route.query.runId === id) failure.value = error.message
  }
}
watch(() => route.query.runId, restore, { immediate: true })

async function start() {
  busy.value = true
  try {
    const result = await createRun()
    await router.push({ path: '/workbench', query: { runId: result.runId, step: 'W01' } })
    ElMessage.success('已创建任务 #' + result.runId)
  } catch (error) { ElMessage.error(error.message) }
  finally { busy.value = false }
}
</script>

<template>
  <RouterView v-if="route.path === '/test-form'" />
  <div v-else class="shell">
    <div v-if="menu" class="shade" @click="menu = false"></div>
    <aside :class="{ open: menu }">
      <div class="brand"><span class="logo"><Layers /></span>服装电商需求分析</div>
      <nav v-for="[group, links] in groups" :key="group">
        <small>{{ group }}</small>
        <RouterLink v-for="[path, label, icon] in links" :key="path"
          :to="{ path: '/' + path, query: { runId: route.query.runId, versionId: route.query.versionId } }"
          @click="menu = false"><component :is="icon" />{{ label }}</RouterLink>
      </nav>
      <button class="help" @click="panel = '操作指引'; menu = false"><CircleHelp />操作指引</button>
    </aside>
    <section class="workspace">
      <header>
        <button class="mobile" aria-label="打开导航" @click="menu = true"><Menu /></button>
        <strong>{{ route.query.runId ? '任务 #' + route.query.runId : '尚未创建任务' }}</strong>
        <span class="tag">{{ route.query.versionId ? '版本 #' + route.query.versionId : '暂无版本' }}</span>
        <div class="spacer"></div>
        <button @click="panel = '模型通信'"><Radio />模型通信</button>
        <button class="primary" :disabled="busy" @click="start"><Plus />{{ busy ? '创建中' : '新建任务' }}</button>
      </header>
      <main>
        <div v-if="failure" class="error">{{ failure }} <button @click="restore(route.query.runId)">重试</button></div>
        <RouterView v-slot="{Component}"><component :is="Component" :run="run" /></RouterView>
      </main>
    </section>
    <ElDrawer :model-value="!!panel" :title="panel" size="min(460px, 95vw)" @close="panel = ''">
      <ModelLog v-if="panel === '模型通信'" :run="run" />
      <template v-else>
        <h3>从一条资料开始</h3>
        <ol><li>新建任务，保留带任务编号的网址。</li><li>填写资料来源，粘贴原文并登记。</li><li>点击资料标题回查原文，刷新页面可恢复当前任务。</li><li>切换步骤只查看页面。标有“待接入”的操作尚未开放。</li></ol>
      </template>
    </ElDrawer>
  </div>
</template>
