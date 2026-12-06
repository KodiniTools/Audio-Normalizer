<template>
  <!-- Loading overlay — all processes report their progress here -->
  <div v-if="isLoading" class="loading-overlay">
    <div
      class="loading-card"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="messageId"
      @keydown.esc.prevent="cancel"
    >
      <div class="spinner" />
      <p :id="messageId" class="loading-message">{{ loadingMessage }}</p>
      <div class="loading-progress">
        <div class="loading-progress-track">
          <div
            class="loading-progress-fill"
            :class="{ 'loading-progress-fill--indeterminate': loadingProgress === null }"
            :style="loadingProgress !== null ? { width: loadingProgress + '%' } : undefined"
          />
        </div>
        <span v-if="loadingProgress !== null" class="loading-progress-pct">
          {{ Math.round(loadingProgress) }}%
        </span>
      </div>
      <!-- Nur Exporte (MP3/WebM/WAV, ZIP) sind abbrechbar; sie lesen die bearbeiteten
           Dateien nur, ein Abbruch verwirft lediglich die halb fertige Exportdatei. -->
      <button
        v-if="canCancelExport"
        ref="cancelBtn"
        type="button"
        class="btn btn--ghost loading-cancel"
        :aria-describedby="hintId"
        @click="cancel"
      >
        <X :size="16" aria-hidden="true" />
        {{ t('app.cancelExport') }}
      </button>
      <p v-if="canCancelExport" :id="hintId" class="loading-cancel-hint">
        {{ t('app.cancelExportHint') }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { nextTick, ref, watch } from 'vue'
  import { storeToRefs } from 'pinia'
  import { X } from 'lucide-vue-next'
  import { useAudioStore } from '../stores/audioStore'
  import { useI18n } from '../composables/useI18n'

  const store = useAudioStore()
  const { t } = useI18n()
  const { isLoading, loadingMessage, loadingProgress, canCancelExport } = storeToRefs(store)

  // Das Overlay gibt es nur einmal pro Seite, feste IDs genügen.
  const messageId = 'loading-overlay-message'
  const hintId = 'loading-overlay-cancel-hint'
  const cancelBtn = ref<HTMLButtonElement | null>(null)

  const cancel = (): void => {
    if (canCancelExport.value) store.cancelExport()
  }

  // Fokus auf „Abbrechen“, sobald ein Export startet: Tastatur (Enter/Leertaste,
  // Escape) und Screenreader erreichen den Abbruch ohne Umweg.
  watch(
    () => isLoading.value && canCancelExport.value,
    async (show) => {
      if (!show) return
      await nextTick()
      cancelBtn.value?.focus()
    },
  )
</script>
