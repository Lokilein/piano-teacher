<script setup lang="ts">
import { computed } from 'vue'
import { ALL_KEYS, keyId, keyName, signatureFifths } from '@/theory'
import { useSettingsStore } from '../../stores/settings'

/** All major and minor keys, ordered along the circle of fifths. */
const model = defineModel<string>({ required: true })
const { settings } = useSettingsStore()
const options = computed(() =>
  [...ALL_KEYS]
    .sort((a, b) => signatureFifths(a) - signatureFifths(b) || a.mode.localeCompare(b.mode))
    .map((k) => ({ id: keyId(k), label: keyName(k, settings.naming) })),
)
</script>

<template>
  <select v-model="model" aria-label="Tonart">
    <option v-for="option in options" :key="option.id" :value="option.id">{{ option.label }}</option>
  </select>
</template>
