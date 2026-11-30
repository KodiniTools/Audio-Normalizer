// Regressionstests für die Befunde A1–A11 (Stand 2026-11-30).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { runOp, calcRMS } from '../src/workers/dspCore'
import type { DspOp, DspParams } from '../src/types'

const { run, shareFiles } = vi.hoisted(() => ({
  run: vi.fn(),
  shareFiles: vi.fn(async () => undefined),
}))
vi.mock('../src/utils/dspPool', () => ({ dspPool: { run } }))
vi.mock('../src/utils/sharedFileRepository', () => ({ shareFiles }))

import { useAudioStore } from '../src/stores/audioStore'
import { PRESETS } from '../src/data/presets'
import { uniqueEntryName } from '../src/composables/useAudioExport'
import { useFileDrop } from '../src/composables/useFileDrop'
import { useLeaveWarning } from '../src/composables/useLeaveWarning'
import { isValidDb, isValidRms } from '../src/utils/audioUtils'

const FS = 8000
const sine = (seconds: number, amp: number): Float32Array => {
  const out = new Float32Array(Math.round(seconds * FS))
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * 440 * i) / FS)
  return out
}
// FakeAudioContext liefert 1 Kanal mit 8 kHz, Länge = Bytes / 4.
const wav = (name: string, seconds = 3): File =>
  new File([new Uint8Array(seconds * FS * 4)], name, { type: 'audio/wav' })

type Job = { op: DspOp; channels: Float32Array[]; sampleRate: number; params: DspParams }
// Eingänge je Aufruf, kopiert vor der (in-place) Verarbeitung.
let inputs: { op: DspOp; channels: Float32Array[] }[][] = []
const realDsp = async (jobs: Job[]) => {
  inputs.push(jobs.map((j) => ({ op: j.op, channels: j.channels.map((c) => c.slice()) })))
  return jobs.map((job) => {
    try {
      return { ok: true, channels: job.channels, ...runOp(job.op, job.channels, FS, job.params) }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })
}

const loadOne = async (amp = 0.1) => {
  const store = useAudioStore()
  await store.handleFilesInput([wav('a.wav')])
  const file = store.audioFiles[0]
  file.originalBuffer.getChannelData(0).set(sine(3, amp))
  file.rms = calcRMS([file.originalBuffer.getChannelData(0)])
  file.originalRms = file.rms
  run.mockClear()
  shareFiles.mockClear()
  return store
}

const lastToast = (store: ReturnType<typeof useAudioStore>) => store.toasts.at(-1)

beforeEach(() => {
  setActivePinia(createPinia())
  run.mockReset()
  run.mockImplementation(realDsp)
  inputs = []
})

describe('A1: Presets und EBU R128 bauen auf dem aktuellen Stand auf', () => {
  it('ein Preset nach einer Kompression rechnet mit dem komprimierten Stand', async () => {
    const store = await loadOne()
    await store.applyDynamicCompressionAll()
    const compressed = store.audioFiles[0].processedBuffer!.getChannelData(0).slice()
    await store.applyPreset(PRESETS[0])
    const presetJob = inputs.at(-1)![0]
    expect(presetJob.op).toBe('ebur128')
    expect(presetJob.channels[0]).toEqual(compressed)
  })

  it('der Album-Modus misst den aktuellen Stand', async () => {
    const store = await loadOne()
    await store.applyGlobalDb()
    const current = store.audioFiles[0].processedBuffer!.getChannelData(0).slice()
    store.albumMode = true
    await store.applyEBUR128()
    const measureJob = inputs.at(-2)![0]
    expect(measureJob.op).toBe('albumMeasure')
    expect(measureJob.channels[0]).toEqual(current)
  })
})

describe('A2: „Anwenden“ in der Zeile', () => {
  it('ändert bei unverändertem Wert nichts, auch bei mehrfachem Klick', async () => {
    const store = await loadOne()
    const file = store.audioFiles[0]
    for (let i = 0; i < 3; i++) await store.updateFile({ ...file, targetRms: file.rms })
    expect(run).not.toHaveBeenCalled()
    expect(file.processed).toBe(false)
    expect(lastToast(store)?.type).toBe('info')
  })

  it('bringt das angezeigte Gesamt-RMS auf den eingegebenen Wert', async () => {
    const store = await loadOne(0.1)
    const file = store.audioFiles[0]
    await store.updateFile({ ...file, targetRms: 0.05 })
    expect((run.mock.calls[0][0][0] as Job).params.rmsMeasure).toBe('overall')
    expect(file.rms).toBeCloseTo(0.05, 4)
    // Ein zweiter Klick mit dem neuen Wert ändert nichts mehr.
    run.mockClear()
    await store.updateFile({ ...file, targetRms: file.rms })
    expect(run).not.toHaveBeenCalled()
  })
})

describe('A3: Eingaben werden geprüft', () => {
  it('Grenzen der Felder', () => {
    expect([isValidRms(0.5), isValidRms(1), isValidRms(0.01)]).toEqual([true, true, true])
    expect([isValidRms(0), isValidRms(-0.5), isValidRms(''), isValidRms(NaN)]).toEqual([
      false,
      false,
      false,
      false,
    ])
    expect([isValidDb(-20), isValidDb(0), isValidDb(-60)]).toEqual([true, true, true])
    expect([isValidDb(3), isValidDb(-61), isValidDb('')]).toEqual([false, false, false])
  })

  it('leeres RMS-Feld: Warnung, Datei unverändert', async () => {
    const store = await loadOne()
    ;(store as unknown as { globalRmsValue: unknown }).globalRmsValue = ''
    await store.applyGlobalRms()
    expect(run).not.toHaveBeenCalled()
    expect(store.audioFiles[0].processed).toBe(false)
    expect(lastToast(store)?.type).toBe('warning')
  })

  it('dB-Wert über 0: Warnung, Datei unverändert', async () => {
    const store = await loadOne()
    store.globalDbValue = 6
    await store.applyGlobalDb()
    expect(run).not.toHaveBeenCalled()
    expect(lastToast(store)?.type).toBe('warning')
  })

  it('RMS 0 in der Zeile: Warnung statt stummer Datei', async () => {
    const store = await loadOne()
    const file = store.audioFiles[0]
    await store.updateFile({ ...file, targetRms: 0 })
    expect(run).not.toHaveBeenCalled()
    expect(lastToast(store)?.type).toBe('warning')
  })
})

describe('A4: Fehler bei der Bearbeitung werden gemeldet', () => {
  it('Worker-Fehler: Meldung vom Typ error, keine Erfolgsmeldung, kein Verlauf', async () => {
    const store = await loadOne()
    const before = store.historyPast.length
    const toastsBefore = store.toasts.length
    run.mockResolvedValueOnce([{ ok: false, error: 'boom' }])
    await store.applyNoiseReductionAll()
    expect(store.toasts.slice(toastsBefore).map((t) => t.type)).toEqual(['error'])
    expect(lastToast(store)?.type).toBe('error')
    expect(lastToast(store)?.message).toContain('a.wav')
    expect(store.historyPast.length).toBe(before)
    expect(store.audioFiles[0].processed).toBe(false)
  })
})

describe('A6: ZIP-Namen', () => {
  it('hängt bei gleichen Namen „ (2)“ an, ohne Rücksicht auf Groß-/Kleinschreibung', () => {
    const used = new Set<string>()
    expect(uniqueEntryName('Intro.wav', used)).toBe('Intro.wav')
    expect(uniqueEntryName('Intro.wav', used)).toBe('Intro (2).wav')
    expect(uniqueEntryName('intro.wav', used)).toBe('intro (3).wav')
    expect(uniqueEntryName('Outro.wav', used)).toBe('Outro.wav')
  })
})

describe('A7: Preset-Meldung', () => {
  it('nennt den Namen des Presets, nicht die interne Kennung', async () => {
    const store = await loadOne()
    const audiobook = PRESETS.find((p) => p.id === 'audiobook')!
    await store.applyPreset(audiobook)
    expect(lastToast(store)?.message).toContain('Hörbuch')
    expect(lastToast(store)?.message).not.toContain('„audiobook“')
  })
})

describe('A8: Hinweis beim Schließen', () => {
  it('fragt nur nach, solange Dateien geladen sind', () => {
    let files = 1
    const { onBeforeUnload } = useLeaveWarning(() => files > 0)
    const ev = { preventDefault: vi.fn(), returnValue: undefined as unknown }
    onBeforeUnload(ev as unknown as BeforeUnloadEvent)
    expect(ev.preventDefault).toHaveBeenCalled()
    files = 0
    const ev2 = { preventDefault: vi.fn() }
    onBeforeUnload(ev2 as unknown as BeforeUnloadEvent)
    expect(ev2.preventDefault).not.toHaveBeenCalled()
  })
})

describe('A9: kein Speichern im Browser nach Bearbeitungen', () => {
  it('Bearbeiten, Rückgängig und Wiederherstellen schreiben nicht in IndexedDB', async () => {
    const store = await loadOne()
    await store.applyGlobalDb()
    await store.applyPreset(PRESETS[0])
    store.undo()
    store.redo()
    expect(shareFiles).not.toHaveBeenCalled()
  })
})

describe('A10: Ablegen meldet Nicht-Audio-Dateien', () => {
  it('gibt alle abgelegten Dateien weiter, damit die Prüfung sie melden kann', async () => {
    const handle = vi.fn()
    const { handleDrop } = useFileDrop(handle)
    const image = new File([new Uint8Array(4)], 'bild.png', { type: 'image/png' })
    const entry = {
      isFile: true,
      isDirectory: false,
      file: (ok: (f: File) => void) => ok(image),
    }
    await handleDrop({
      dataTransfer: { items: [{ webkitGetAsEntry: () => entry }] },
    } as unknown as DragEvent)
    expect(handle).toHaveBeenCalledWith([image])
  })

  it('der Store meldet die Datei als ungültig', async () => {
    const store = useAudioStore()
    await store.handleFilesInput([new File([new Uint8Array(4)], 'bild.png', { type: 'image/png' })])
    expect(store.toasts.map((t) => t.message)).toContain('bild.png ist keine gültige Audiodatei')
  })
})

describe('A11: EBU R128 und Presets bei Stille', () => {
  it("'ebur128' meldet 'silent', wenn nichts über -70 LUFS liegt", () => {
    expect(() => runOp('ebur128', [sine(3, 1e-5)], FS, { targetLufs: -14 })).toThrow('silent')
    expect(() => runOp('ebur128', [new Float32Array(FS * 3)], FS, { targetLufs: -14 })).toThrow(
      'silent',
    )
  })

  it('Preset auf stiller Datei: Hinweis „zu leise“, Datei unverändert', async () => {
    const store = await loadOne(1e-5)
    await store.applyPreset(PRESETS[0])
    expect(store.audioFiles[0].processed).toBe(false)
    expect(lastToast(store)?.message).toContain('zu leise')
  })
})
