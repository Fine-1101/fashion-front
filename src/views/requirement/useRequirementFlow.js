// B 模块（W04–W07）页面共用的流程逻辑：当前版本、步骤执行与路由衔接。
import { ElMessage } from 'element-plus'
import { computed, inject, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { runStep, versionDetail } from '../../api/requirement.js'
import { str } from './requirementKit.js'

/**
 * 页面与工作台、路由的衔接：
 * - runId 优先取 props.run（App.vue 的 <RouterView :run="run" />），其次取路由查询参数；
 * - versionId 取路由查询参数。工作台单步执行（A 的 WorkflowService 调 B 的 RequirementSteps）
 *   取得草稿版本后会把 versionId 写回查询参数，本模块页面监听该参数并读取版本快照；
 * - execute：页面通过本模块接口执行单步（与工作台单步是同一实现，同样沿用草稿/暂停），
 *   完成后把 versionId 写回查询参数，并通知工作台刷新进度（workbench.refresh 若提供）。
 */
export function useRequirementFlow(props) {
  const route = useRoute()
  const router = useRouter()
  const workbench = inject('workbench', null)
  const version = ref(null)
  const busy = ref(false)
  const error = ref('')
  const runId = computed(() => str(props.run?.runId || route.query.runId))
  const versionId = computed(() => str(route.query.versionId))

  function setVersion(data) {
    if (!data) return
    version.value = data
    if (data.versionId && str(data.versionId) !== versionId.value)
      router.replace({ query: { ...route.query, versionId: str(data.versionId) } })
  }

  async function refresh() {
    version.value = null
    error.value = ''
    if (!runId.value || !versionId.value) return
    try {
      version.value = await versionDetail(runId.value, versionId.value)
    } catch (e) {
      error.value = e.message
    }
  }

  watch([runId, versionId], refresh, { immediate: true })

  async function selectVersion(next) {
    if (!next || str(next) === versionId.value) return
    await router.replace({ query: { ...route.query, versionId: str(next) } })
  }

  /** 执行 W04/W05/W06：调用本模块单步接口（同一 RequirementSteps 实现），永不触发成功状态的重复写入。 */
  async function execute(code, extra = {}) {
    if (!runId.value) { ElMessage.warning('请先点击右上角「新建任务」'); return null }
    if (busy.value) return null
    busy.value = true
    error.value = ''
    try {
      const body = { versionId: versionId.value || undefined }
      if (code === 'W04' && extra.question !== undefined) body.question = extra.question
      const data = await runStep(runId.value, code, body)
      setVersion(data)
      ElMessage.success(`${code} 执行完成`)
      workbench?.refresh?.()
      return data
    } catch (e) {
      error.value = e.message
      ElMessage.error(e.message)
      return null
    } finally {
      busy.value = false
    }
  }

  return { route, router, workbench, version, busy, error, runId, versionId, setVersion, refresh, selectVersion, execute }
}
