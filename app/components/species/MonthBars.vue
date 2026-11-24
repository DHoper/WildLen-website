<script setup lang="ts">
import { computed } from 'vue'

/** 12-month observation histogram — "when is this animal seen?". One colour; the current month is outlined. */
const props = defineProps<{ monthly: number[] }>()
const { t } = useI18n()
const { formatMonth } = useFormat()
const max = computed(() => Math.max(1, ...props.monthly))
const now = new Date().getMonth()
const label = computed(() => `${t('species.monthlyAria')}: ${props.monthly.map((n, i) => `${formatMonth(i + 1)} ${n}`).join(', ')}`)
</script>

<template>
  <figure>
    <div class="flex h-20 items-end gap-1 border-b border-line" role="img" :aria-label="label">
      <div v-for="(n, i) in monthly" :key="i" class="group relative flex h-full flex-1 flex-col justify-end">
        <span class="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-muted opacity-0 transition group-hover:opacity-100">{{ n }}</span>
        <div
          class="w-full rounded-t-[3px] bg-forest-500 transition-all duration-500"
          :class="i === now && n ? 'outline-2 outline-offset-1 outline-ochre-500' : ''"
          :style="{ height: n ? `${Math.max(10, (n / max) * 100)}%` : 0 }"
        />
      </div>
    </div>
    <div class="mt-1.5 flex gap-1 text-center text-[10px] text-muted">
      <span v-for="i in 12" :key="i" class="flex-1"><span class="inline-block min-w-5 rounded px-0.5" :class="i - 1 === now ? 'font-bold text-ink ring-1 ring-ochre-500' : ''">{{ i }}</span></span>
    </div>
  </figure>
</template>
