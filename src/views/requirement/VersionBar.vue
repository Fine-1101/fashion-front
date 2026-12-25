<script setup>
import { versionStateText, str, timeText } from './requirementKit.js'
defineProps({ version: Object, versions: { type: Array, default: () => [] } })
const emit = defineEmits(['select'])
</script>

<template>
  <div class="version-bar">
    <template v-if="versions.length">
      <label>版本
        <select :value="str(version?.versionId)" @change="emit('select', $event.target.value)">
          <option v-for="v in versions" :key="v.versionId" :value="str(v.versionId)">
            {{ v.versionNo }} · {{ versionStateText[v.state] || v.state }}
          </option>
        </select>
      </label>
    </template>
    <template v-else-if="version">
      <span class="tag">版本 {{ version.versionNo }}</span>
    </template>
    <template v-if="version">
      <span class="tag">{{ versionStateText[version.state] || version.state }}</span>
      <span v-if="version.approvedBy" class="small">审核人 {{ version.approvedBy }} · {{ timeText(version.approvedAt) }}</span>
      <span v-if="version.parentId" class="small">基于版本 #{{ version.parentId }}</span>
    </template>
    <span v-else class="small muted">尚未生成草稿版本：先执行 W04 抽取与建模</span>
  </div>
</template>

<style scoped>
.version-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.version-bar select { height: 32px; margin: 0; width: auto; min-width: 160px; }
.muted { color: var(--muted); }
</style>
