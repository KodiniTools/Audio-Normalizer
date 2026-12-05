<template>
  <!-- App-Ansicht im Konsolen-Look des MP3 Konverters: links die dunkle Konsole
       (Eingang, Zielwerte, Presets, Werkzeuge), rechts Aktionen und Weiterleitung,
       darunter die Playliste über die volle Breite. -->
  <div class="audio-app console-look">
    <header class="app-header">
      <div class="header-titles">
        <h1 class="app-title">
          <span class="app-title-lead">{{ titleParts.first }}</span>
          <template v-if="titleParts.rest">
            {{ ' ' }}<span class="app-title-accent">{{ titleParts.rest }}</span>
          </template>
        </h1>
        <p class="app-subtitle">{{ t('app.subtitle') }}</p>
      </div>
      <div class="header-actions">
        <router-link to="/" class="back-link">← {{ t('nav.backToHome') }}</router-link>
        <div class="header-controls-slot">
          <HeaderControls />
        </div>
      </div>
    </header>

    <main class="app-section">
      <div class="container">
        <div class="app-container">
          <!-- Shared files banner -->
          <div v-if="sharedBanner" class="alert" :class="'alert--' + sharedBanner.type">
            <component :is="statusIcons[sharedBanner.type]" :size="15" />
            <span>{{ sharedBanner.message }}</span>
          </div>

          <div class="workbench">
            <!-- Konsole: Eingang und Bearbeitung -->
            <section class="console" :aria-label="t('app.consoleLabel')">
              <div class="console-screen">
                <div class="console-screen-head">
                  <span class="console-screen-label" aria-hidden="true">{{
                    t('app.consoleInput')
                  }}</span>
                  <h2 class="console-screen-title">{{ t('app.consoleUpload') }}</h2>
                  <span class="console-screen-meta">{{ t('app.consoleFormats') }}</span>
                </div>
                <AppDropZone />
              </div>

              <!-- Global normalisation controls -->
              <NormalizationControls />

              <!-- Preset selector -->
              <PresetSelector
                :disabled="isProcessing || audioFiles.length === 0"
                @apply="store.applyPreset"
              />

              <!-- Effects strip -->
              <EffectsStrip />
            </section>

            <!-- Seitenspalte: Aktionen und Weiterleitung -->
            <aside class="side">
              <section class="side-panel" aria-labelledby="side-actions-heading">
                <h2 id="side-actions-heading" class="side-heading">
                  {{ t('app.actionsHeading') }}
                </h2>
                <!-- Toolbar: export / delete / reset -->
                <AppToolbar />
              </section>

              <section class="side-panel" :aria-label="t('app.sendTo')">
                <!-- Send-to panel -->
                <SendToPanel />
              </section>
            </aside>
          </div>

          <!-- Interactive playlist + player bar -->
          <section class="playlist-panel" aria-labelledby="playlist-heading">
            <h2 id="playlist-heading" class="side-heading">{{ t('app.playlistHeading') }}</h2>
            <PlaylistPanel />
          </section>
        </div>
      </div>
    </main>

    <!-- Subtle toast notifications — every action reports its outcome here -->
    <ToastStack />

    <!-- Loading overlay — all processes report their progress here -->
    <LoadingOverlay />
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { storeToRefs } from 'pinia'
  import { useRoute, useRouter } from 'vue-router'
  import { CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-vue-next'
  import { useI18n } from '../composables/useI18n'
  import { useAudioStore } from '../stores/audioStore'
  import { useSharedFiles } from '../composables/useSharedFiles'
  import { useUndoRedoShortcuts } from '../composables/useUndoRedoShortcuts'
  import { useLeaveWarning } from '../composables/useLeaveWarning'
  import HeaderControls from '../components/HeaderControls.vue'
  import PresetSelector from '../components/PresetSelector.vue'
  import AppDropZone from '../components/AppDropZone.vue'
  import AppToolbar from '../components/AppToolbar.vue'
  import SendToPanel from '../components/SendToPanel.vue'
  import NormalizationControls from '../components/NormalizationControls.vue'
  import EffectsStrip from '../components/EffectsStrip.vue'
  import PlaylistPanel from '../components/PlaylistPanel.vue'
  import LoadingOverlay from '../components/LoadingOverlay.vue'
  import ToastStack from '../components/ToastStack.vue'
  import { splitHeroTitle } from '../utils/heroTitle'
  import '../assets/audio-app.css'
  import '../assets/kodini-controls-stage3.css'
  import '../assets/kodini-workspace-stage4.css'
  import '../assets/kodini-console-stage5.css'

  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()

  const store = useAudioStore()
  const { audioFiles, isProcessing } = storeToRefs(store)

  const { sharedBanner } = useSharedFiles(store.handleSharedFiles, t, route, router)

  // Ctrl/Cmd+Z → undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y → redo (only on the app page).
  useUndoRedoShortcuts(store.undo, store.redo)

  // Closing or reloading the tab would discard the loaded files and history.
  useLeaveWarning(() => audioFiles.value.length > 0)

  /** Titel zweifarbig wie im MP3 Konverter: erstes Wort Gold, Rest Blau. */
  const titleParts = computed(() => splitHeroTitle(t('app.title')))

  const statusIcons = {
    success: CheckCircle,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  }
</script>
