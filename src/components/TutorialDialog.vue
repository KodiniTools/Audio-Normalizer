<template>
  <!--
    Natives <dialog> über showModal(): liegt über allen klebenden Leisten, hält den
    Fokus im Fenster, schliesst mit Esc und gibt den Fokus an den Button zurück.
    Das Element füllt den Viewport und dunkelt ab; ein Klick darauf (neben das
    Fenster) schliesst ebenfalls.
  -->
  <dialog
    ref="dialog"
    class="tutorial-dialog"
    aria-labelledby="tutorial-dialog-title"
    @close="onClose"
    @click.self="close"
  >
    <div class="tutorial-window">
      <header class="tutorial-head">
        <h2 id="tutorial-dialog-title" class="tutorial-title">{{ t('tutorial-video-label') }}</h2>
        <button type="button" class="btn-hero tutorial-close" @click="close">
          {{ t('tutorial-close') }}
        </button>
      </header>
      <video
        ref="video"
        class="tutorial-video"
        controls
        playsinline
        preload="none"
        :aria-label="t('tutorial-video-label')"
      >
        <source :src="TUTORIAL_VIDEO_URL" type="video/mp4" />
        <track kind="subtitles" srclang="en" label="English" :src="TUTORIAL_SUBTITLES_EN_URL" />
      </video>
    </div>
  </dialog>
</template>

<script setup lang="ts">
  import { onBeforeUnmount, ref } from 'vue'
  import { useI18n } from '../composables/useI18n'
  import {
    TUTORIAL_SUBTITLES_EN_URL,
    TUTORIAL_VIDEO_URL,
    applyTutorialSubtitles,
  } from '../utils/tutorialVideo'

  const { t, locale } = useI18n()

  const dialog = ref<HTMLDialogElement | null>(null)
  const video = ref<HTMLVideoElement | null>(null)

  /** Seite dahinter nicht mitscrollen lassen, solange das Fenster offen ist. */
  const lockScroll = (locked: boolean): void => {
    document.documentElement.style.overflow = locked ? 'hidden' : ''
  }

  /** Öffnet das Fenster und startet das Video; auf Englisch mit Untertiteln. */
  const open = async (): Promise<void> => {
    if (!dialog.value || !video.value || dialog.value.open) return
    dialog.value.showModal()
    lockScroll(true)
    applyTutorialSubtitles(video.value.textTracks, locale.value)
    try {
      await video.value.play()
    } catch (err) {
      // Blockiert der Browser den Start oder wird sofort geschlossen: Player bleibt bedienbar.
      console.warn('Tutorial-Video konnte nicht automatisch starten', err)
    }
  }

  const close = (): void => dialog.value?.close()

  /** Läuft bei jedem Schliessen, auch über Esc. */
  const onClose = (): void => {
    video.value?.pause()
    lockScroll(false)
  }

  onBeforeUnmount(onClose)

  defineExpose({ open })
</script>

<style scoped>
  .tutorial-dialog {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: var(--ds-space-4);
    border: 0;
    background: color-mix(in srgb, var(--ds-surface-0) 85%, transparent);
    color: var(--ds-text);
    overflow: auto;
  }

  /* display nur im offenen Zustand setzen, sonst wäre das Fenster immer sichtbar */
  .tutorial-dialog[open] {
    display: flex;
  }

  .tutorial-dialog::backdrop {
    background: transparent;
  }

  /* Breite zusätzlich an der Höhe begrenzt, damit das Video auch quer ganz sichtbar bleibt */
  .tutorial-window {
    width: min(100%, 1000px, calc((100dvh - 140px) * 16 / 9));
    min-width: min(100%, 280px);
    margin: auto;
    padding: var(--ds-space-4);
    border: var(--ds-border-width) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-lg);
    background: var(--ds-surface-1);
    box-shadow: var(--ds-shadow-overlay);
  }

  .tutorial-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-4);
    margin-bottom: var(--ds-space-4);
  }

  .tutorial-title {
    margin: 0;
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-regular);
    line-height: var(--ds-leading-tight);
    color: var(--ds-text);
  }

  .tutorial-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: var(--ds-control-lg);
    padding: 0 var(--ds-space-4);
    border-radius: var(--ds-radius-md);
    font-size: var(--ds-text-md);
    cursor: pointer;
  }

  .tutorial-video {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    border-radius: var(--ds-radius-md);
    background: var(--ds-surface-2);
  }
</style>
