import { ref, computed } from 'vue'
import type { AudioFileData } from '../types'
import { bufferToWave } from '../utils/audioUtils'
import { shareFiles } from '../utils/sharedFileRepository'

export interface TargetTool {
  key: string
  url: string
}

export const TARGET_TOOLS: TargetTool[] = [
  { key: 'musikplayer', url: 'https://kodinitools.com/ultimativer-musikplayer/app/' },
  { key: 'playlistGenerator', url: 'https://kodinitools.com/playlist_generator/app' },
  { key: 'playlistKonverter', url: 'https://kodinitools.com/playlistkonverter/app.html' },
]

export function useSendToTool(
  getFiles: () => AudioFileData[],
  onResult?: (result: { ok: boolean; tool: TargetTool }) => void,
) {
  const isSending = ref(false)
  const sentToTool = ref<string | null>(null)

  const hasNormalizedFiles = computed(() => getFiles().some((f) => f.processedBlobUrl !== null))

  const sendToTool = async (tool: TargetTool): Promise<void> => {
    if (!hasNormalizedFiles.value || isSending.value) return

    isSending.value = true
    sentToTool.value = null

    // Open a blank tab SYNCHRONOUSLY within the user gesture so the popup
    // blocker lets it through, write the files to IndexedDB, and only then
    // point the tab at the target tool, so it finds the files on its first read.
    // The normalizer writes to IndexedDB only here, not after every edit.
    const win = window.open('about:blank', '_blank')
    if (win) win.opener = null

    try {
      const blobs = getFiles()
        .map((f) => {
          const buf = f.processedBuffer ?? f.originalBuffer
          if (!buf) return null
          const blob = bufferToWave(buf, 0, buf.length)
          const baseName = f.name.replace(/\.[^/.]+$/, '')
          return { name: `${baseName}.wav`, blob }
        })
        .filter((x): x is { name: string; blob: Blob } => x !== null)

      await shareFiles(blobs, 'audionormalizer')

      const separator = tool.url.includes('?') ? '&' : '?'
      const targetUrl = `${tool.url}${separator}source=audionormalizer`
      if (win && !win.closed) win.location.href = targetUrl
      else window.open(targetUrl, '_blank')
      sentToTool.value = tool.key
      onResult?.({ ok: true, tool })
    } catch (error) {
      console.error('[AudioNormalizer] sendToTool failed:', error)
      win?.close()
      onResult?.({ ok: false, tool })
    } finally {
      isSending.value = false
      setTimeout(() => {
        sentToTool.value = null
      }, 4000)
    }
  }

  return { isSending, sentToTool, hasNormalizedFiles, sendToTool, TARGET_TOOLS }
}
