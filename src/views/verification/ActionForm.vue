<script setup>
import { reactive, watch } from 'vue'
const props = defineProps({ fields: Array, busy: Boolean, label: String })
const emit = defineEmits(['submit'])
const values = reactive({})
watch(() => props.fields, () => {
  Object.keys(values).forEach(key => delete values[key])
  props.fields.forEach(f => values[f[0]] = f[2] ?? '')
}, { immediate: true })
</script>
<template>
  <form @submit.prevent="emit('submit', { ...values })">
    <label v-for="[key, label, , optional] in fields" :key="key">
      {{ label }}<textarea v-model="values[key]" :required="!optional" rows="2" />
    </label>
    <button :disabled="busy">{{ label }}</button>
  </form>
</template>
<style scoped>
form { display: grid; gap: 12px; margin: 16px 0; }
label { display: grid; gap: 5px; }
textarea { padding: 8px; width: 100%; box-sizing: border-box; }
</style>
