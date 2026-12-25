// 当前任务的需求版本列表（供 W04–W07 版本切换使用）。
import { ref, watch } from 'vue'
import { versions } from '../../api/requirement.js'

export function useVersions(getRunId) {
  const list = ref([])
  async function load() {
    const id = getRunId()
    if (!id) { list.value = []; return }
    try { list.value = await versions(id) } catch { list.value = [] }
  }
  watch(getRunId, load, { immediate: true })
  return { list, load }
}
