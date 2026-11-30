<template>
  <div class="controls-panel">
    <div class="controls-row">
      <div class="ctrl-field">
        <label class="ctrl-label" :for="rmsInputId">{{ t('app.globalRms') }}</label>
        <div class="ctrl-row">
          <input
            :id="rmsInputId"
            v-model.number="globalRmsValue"
            type="number"
            step="0.01"
            min="0.01"
            max="1"
            class="ctrl-input"
            :disabled="isProcessing"
          />
          <button
            class="btn btn--accent btn--sm"
            :disabled="isProcessing || audioFiles.length === 0"
            @click="applyGlobalRms"
          >
            {{ t('app.applyRms') }}
          </button>
        </div>
      </div>
      <div class="ctrl-field">
        <label class="ctrl-label" :for="dbInputId">{{ t('app.globalDb') }}</label>
        <div class="ctrl-row">
          <input
            :id="dbInputId"
            v-model.number="globalDbValue"
            type="number"
            step="1"
            min="-60"
            max="0"
            class="ctrl-input"
            :disabled="isProcessing"
          />
          <button
            class="btn btn--accent btn--sm"
            :disabled="isProcessing || audioFiles.length === 0"
            @click="applyGlobalDb"
          >
            {{ t('app.applyDb') }}
          </button>
        </div>
      </div>
    </div>
    <!-- R128 warning: shown when RMS/dB scaling would override broadcast normalisation -->
    <div v-if="r128Applied && audioFiles.length > 0" class="r128-warning">
      <AlertTriangle :size="13" />
      <span>{{ t('app.r128Warning') }}</span>
    </div>

    <div class="controls-row controls-row--bottom">
      <div class="ctrl-field ctrl-field--format">
        <label class="ctrl-label" :for="formatSelectId">{{ t('app.downloadFormat') }}</label>
        <select :id="formatSelectId" v-model="downloadFormat" class="ctrl-select">
          <option value="wav">WAV</option>
          <option value="mp3">MP3 320 kbps</option>
          <option value="webm">WebM / Opus</option>
        </select>
      </div>
      <button
        class="btn btn--primary btn--ebu"
        :disabled="isProcessing || audioFiles.length === 0"
        @click="applyEBUR128"
      >
        <Zap :size="14" />{{ t('app.applyEBU') }}
      </button>
    </div>

    <label class="album-toggle">
      <input v-model="albumMode" type="checkbox" :disabled="isProcessing" />
      <span class="album-toggle-text">
        <span class="album-toggle-label">{{ t('app.albumMode') }}</span>
        <span class="album-toggle-hint">{{ t('app.albumModeHint') }}</span>
      </span>
    </label>
  </div>
</template>

<script setup lang="ts">
  import { useId } from 'vue'
  import { storeToRefs } from 'pinia'
  import { AlertTriangle, Zap } from 'lucide-vue-next'
  import { useI18n } from '../composables/useI18n'
  import { useAudioStore } from '../stores/audioStore'

  const { t } = useI18n()
  const store = useAudioStore()

  // Label ↔ Feld verknüpfen (Screenreader, Klick aufs Label fokussiert das Feld)
  const rmsInputId = useId()
  const dbInputId = useId()
  const formatSelectId = useId()
  const {
    audioFiles,
    globalRmsValue,
    globalDbValue,
    downloadFormat,
    isProcessing,
    r128Applied,
    albumMode,
  } = storeToRefs(store)
  const { applyGlobalRms, applyGlobalDb, applyEBUR128 } = store
</script>
