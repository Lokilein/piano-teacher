<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SegmentedControl from '../components/SegmentedControl.vue'
import ScaleReference from '../components/reference/ScaleReference.vue'
import DegreeReference from '../components/reference/DegreeReference.vue'
import ChordReference from '../components/reference/ChordReference.vue'
import IntervalReference from '../components/reference/IntervalReference.vue'

type Tab = 'scales' | 'degrees' | 'chords' | 'intervals'
const TABS: { value: Tab; label: string }[] = [
  { value: 'scales', label: 'Tonleitern' },
  { value: 'degrees', label: 'Stufen' },
  { value: 'chords', label: 'Akkorde' },
  { value: 'intervals', label: 'Intervalle' },
]

// The tab lives in the URL, so returning to the page keeps it.
const route = useRoute()
const router = useRouter()
const tab = computed<Tab>({
  get: () => (TABS.some((t) => t.value === route.query.tab) ? (route.query.tab as Tab) : 'scales'),
  set: (value) => void router.replace({ query: { tab: value } }),
})
</script>

<template>
  <div class="reference">
    <SegmentedControl v-model="tab" :options="TABS" class="tabs" />
    <ScaleReference v-if="tab === 'scales'" />
    <DegreeReference v-else-if="tab === 'degrees'" />
    <ChordReference v-else-if="tab === 'chords'" />
    <IntervalReference v-else />
  </div>
</template>

<style scoped>
.reference {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-bottom: 2rem;
}
.tabs {
  align-self: flex-start;
}
</style>
