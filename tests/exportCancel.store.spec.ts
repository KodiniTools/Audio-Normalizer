/** Store: „Abbrechen“ im Overlay stoppt den laufenden Export und schließt das Overlay. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const seen: { signal?: AbortSignal } = {}

vi.mock('../src/composables/useAudioExport', () => {
  const waitForAbort = (signal?: AbortSignal) =>
    new Promise<void>((resolve) => {
      seen.signal = signal
      signal?.addEventListener('abort', () => resolve(), { once: true })
    })
  return {
    exportFile: vi.fn(
      async (
        _f: unknown,
        _fmt: string,
        _m: unknown,
        _s: unknown,
        _p: unknown,
        signal?: AbortSignal,
      ) => waitForAbort(signal),
    ),
    exportAll: vi.fn(
      async (
        _f: unknown,
        _fmt: string,
        _p: unknown,
        _m: unknown,
        _s: unknown,
        signal?: AbortSignal,
      ) => waitForAbort(signal),
    ),
  }
})

import { useAudioStore } from '../src/stores/audioStore'
import type { AudioFileData } from '../src/types'

describe('audioStore: Export abbrechen', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    seen.signal = undefined
  })

  it('Einzelexport: abbrechbar, danach Overlay zu', async () => {
    const store = useAudioStore()
    expect(store.canCancelExport).toBe(false)
    const run = store.exportFile({ name: 'a.wav' } as AudioFileData, 'mp3')
    expect(store.isLoading).toBe(true)
    expect(store.canCancelExport).toBe(true)

    store.cancelExport()
    await run

    expect(seen.signal?.aborted).toBe(true)
    expect(store.canCancelExport).toBe(false)
    expect(store.isLoading).toBe(false)
  })

  it('ZIP-Export: abbrechbar, bearbeitete Dateien bleiben in der Liste', async () => {
    const store = useAudioStore()
    const file = { id: 'x', name: 'Burn the Script.wav', processed: true } as AudioFileData
    store.audioFiles.push(file)
    const run = store.exportAll()
    expect(store.canCancelExport).toBe(true)

    store.cancelExport()
    await run

    expect(seen.signal?.aborted).toBe(true)
    expect(store.isLoading).toBe(false)
    expect(store.audioFiles).toHaveLength(1)
    expect(store.audioFiles[0]!.processed).toBe(true)
  })
})
