/**
 * Abbruch des Exports (Einzeldatei und ZIP, v. a. MP3-Konvertierung):
 * - der MP3-Worker wird beendet, es wird nichts heruntergeladen oder gespeichert,
 * - die bearbeiteten Dateien (processedBuffer, Werte, Flags) bleiben unverändert,
 * - der Status meldet den Abbruch statt eines Fehlers.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/utils/audioUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/utils/audioUtils')>()
  return {
    ...actual,
    triggerDownload: vi.fn(),
    pickSaveFileHandle: vi.fn(() => null),
    writeBlobToFileHandle: vi.fn(async () => undefined),
  }
})

import { abortable, exportAll, exportFile, isAbortError } from '../src/composables/useAudioExport'
import { triggerDownload } from '../src/utils/audioUtils'
import type { AudioFileData } from '../src/types'

/** MP3-Worker-Attrappe: meldet Fortschritt, wird aber nie fertig. */
class HangingWorker {
  static instances: HangingWorker[] = []
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  terminated = false
  constructor() {
    HangingWorker.instances.push(this)
  }
  postMessage(): void {
    queueMicrotask(() => this.onmessage?.({ data: { progress: 40 } } as MessageEvent))
  }
  terminate(): void {
    this.terminated = true
  }
}

const fakeBuffer = (samples: number[]): AudioBuffer => {
  const data = Float32Array.from(samples)
  return {
    numberOfChannels: 1,
    sampleRate: 44100,
    length: data.length,
    duration: data.length / 44100,
    getChannelData: () => data,
  } as unknown as AudioBuffer
}

const makeFile = (name: string): AudioFileData =>
  ({
    id: name,
    name,
    originalBuffer: fakeBuffer([0.1, 0.2, 0.3]),
    processedBuffer: fakeBuffer([0.5, -0.5, 0.25]),
    processed: true,
  }) as unknown as AudioFileData

const snapshot = (file: AudioFileData) => ({
  processedBuffer: file.processedBuffer,
  samples: Array.from(file.processedBuffer!.getChannelData(0)),
  processed: file.processed,
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('abortable', () => {
  it('scheitert sofort mit AbortError und ruft onAbort', async () => {
    const controller = new AbortController()
    const onAbort = vi.fn()
    const pending = abortable(new Promise(() => {}), controller.signal, onAbort)
    controller.abort()
    await expect(pending).rejects.toSatisfy(isAbortError)
    expect(onAbort).toHaveBeenCalledOnce()
  })

  it('reicht das Ergebnis ohne Abbruch durch', async () => {
    const controller = new AbortController()
    await expect(abortable(Promise.resolve(7), controller.signal)).resolves.toBe(7)
  })
})

describe('Export abbrechen', () => {
  beforeEach(() => {
    HangingWorker.instances = []
    vi.stubGlobal('Worker', HangingWorker)
    vi.mocked(triggerDownload).mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ZIP mit MP3: Worker beendet, kein Download, Dateien unverändert', async () => {
    const files = [makeFile('Burn the Script.wav'), makeFile('Intro.wav')]
    const before = files.map(snapshot)
    const setStatus = vi.fn()
    const setProgress = vi.fn()
    const controller = new AbortController()

    const run = exportAll(files, 'mp3', setProgress, vi.fn(), setStatus, controller.signal)
    await flush()
    expect(HangingWorker.instances).toHaveLength(1)

    controller.abort()
    await run

    expect(HangingWorker.instances[0]!.terminated).toBe(true)
    // Die zweite Datei wird nach dem Abbruch nicht mehr angefangen.
    expect(HangingWorker.instances).toHaveLength(1)
    expect(triggerDownload).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith(expect.any(String), 'info')
    expect(setStatus).not.toHaveBeenCalledWith(expect.any(String), 'error')
    expect(files.map(snapshot)).toEqual(before)

    // Späte Fortschrittsmeldungen öffnen das Overlay nicht wieder.
    const calls = setProgress.mock.calls.length
    HangingWorker.instances[0]!.onmessage?.({ data: { progress: 90 } } as MessageEvent)
    expect(setProgress.mock.calls.length).toBe(calls)
  })

  it('Einzeldatei als MP3: Abbruch meldet „abgebrochen“, nichts wird gespeichert', async () => {
    const file = makeFile('Burn the Script.wav')
    const before = snapshot(file)
    const setStatus = vi.fn()
    const controller = new AbortController()

    const run = exportFile(file, 'mp3', vi.fn(), setStatus, vi.fn(), controller.signal)
    await flush()
    controller.abort()
    await run

    expect(HangingWorker.instances[0]!.terminated).toBe(true)
    expect(triggerDownload).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith(expect.any(String), 'info')
    expect(snapshot(file)).toEqual(before)
  })

  it('ohne Abbruch läuft der WAV-Export weiter wie bisher', async () => {
    const setStatus = vi.fn()
    await exportFile(makeFile('Intro.wav'), 'wav', vi.fn(), setStatus, vi.fn(), undefined)
    expect(triggerDownload).toHaveBeenCalledOnce()
    expect(setStatus).toHaveBeenCalledWith(expect.any(String), 'success')
  })
})
