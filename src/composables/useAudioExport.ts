import JSZip from 'jszip'
import { Muxer, ArrayBufferTarget } from 'webm-muxer'
import {
  CONSTANTS,
  bufferToWave,
  triggerDownload,
  pickSaveFileHandle,
  writeBlobToFileHandle,
} from '../utils/audioUtils'
import { useI18n } from './useI18n'
import type { AudioFileData, ExportResult, Mp3WorkerOutput, StatusType } from '../types'

const { t } = useI18n()

type ProgressCallback = ((pct: number) => void) | null

/** Fehler, mit dem ein abgebrochener Export endet (wie fetch: DOMException 'AbortError'). */
const abortError = (): DOMException => new DOMException('Export abgebrochen', 'AbortError')

export const isAbortError = (error: unknown): boolean =>
  (error as DOMException | null)?.name === 'AbortError'

const throwIfAborted = (signal?: AbortSignal): void => {
  if (signal?.aborted) throw abortError()
}

/**
 * Lässt `promise` sofort mit AbortError scheitern, sobald `signal` abbricht.
 * Die Arbeit dahinter (z. B. JSZip) läuft ggf. noch zu Ende, ihr Ergebnis wird aber
 * verworfen; `onAbort` räumt auf, was sich stoppen lässt (Worker, Recorder).
 */
export const abortable = <T>(
  promise: Promise<T>,
  signal?: AbortSignal,
  onAbort?: () => void,
): Promise<T> => {
  if (!signal) return promise
  if (signal.aborted) {
    onAbort?.()
    return Promise.reject(abortError())
  }
  return new Promise<T>((resolve, reject) => {
    const handle = (): void => {
      onAbort?.()
      reject(abortError())
    }
    signal.addEventListener('abort', handle, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', handle)
        resolve(value)
      },
      (error: unknown) => {
        signal.removeEventListener('abort', handle)
        reject(error)
      },
    )
  })
}

const audioBufferToWebMFast = async (
  audioBuffer: AudioBuffer,
  onProgress: ProgressCallback = null,
): Promise<Blob> => {
  const { numberOfChannels, sampleRate, length: totalFrames } = audioBuffer

  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    type: 'webm',
    audio: { codec: 'A_OPUS', numberOfChannels, sampleRate },
  })

  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => {
      throw e
    },
  })
  encoder.configure({
    codec: 'opus',
    numberOfChannels,
    sampleRate,
    bitrate: CONSTANTS.WEBM_KBPS * 1000,
  })

  const chunkSize = 960 * Math.max(1, Math.round(sampleRate / 48000))
  let processedFrames = 0

  for (let offset = 0; offset < totalFrames; offset += chunkSize) {
    const framesInChunk = Math.min(chunkSize, totalFrames - offset)
    const planarData = new Float32Array(framesInChunk * numberOfChannels)
    for (let ch = 0; ch < numberOfChannels; ch++) {
      planarData.set(
        audioBuffer.getChannelData(ch).subarray(offset, offset + framesInChunk),
        ch * framesInChunk,
      )
    }

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: framesInChunk,
      numberOfChannels,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planarData,
    })
    encoder.encode(audioData)
    audioData.close()

    processedFrames += framesInChunk
    if (onProgress) onProgress(Math.min(Math.round((processedFrames / totalFrames) * 100), 99))
  }

  await encoder.flush()
  encoder.close()
  muxer.finalize()

  if (onProgress) onProgress(100)
  return new Blob([target.buffer], { type: 'audio/webm' })
}

const audioBufferToWebMFallback = (
  audioBuffer: AudioBuffer,
  onProgress: ProgressCallback = null,
  signal?: AbortSignal,
): Promise<Blob> => {
  let stop: (() => void) | null = null
  const recording = new Promise<Blob>((resolve, reject) => {
    try {
      const audioContext = new AudioContext()
      audioContext.suspend()

      const dest = audioContext.createMediaStreamDestination()
      const source = audioContext.createBufferSource()
      source.buffer = audioBuffer
      source.connect(dest)

      let mimeType = 'audio/webm;codecs=opus'
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/ogg;codecs=opus'
      }

      const mediaRecorder = new MediaRecorder(dest.stream, {
        mimeType,
        audioBitsPerSecond: CONSTANTS.WEBM_KBPS * 1000,
      })

      const chunks: Blob[] = []
      const duration = audioBuffer.duration * 1000
      const startTime = Date.now()

      let progressInterval: ReturnType<typeof setInterval> | null = null
      if (onProgress) {
        progressInterval = setInterval(() => {
          onProgress!(Math.min(Math.round(((Date.now() - startTime) / duration) * 100), 99))
        }, 100)
      }

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      mediaRecorder.onstop = () => {
        if (progressInterval) clearInterval(progressInterval)
        if (onProgress) onProgress(100)
        audioContext.close()
        resolve(new Blob(chunks, { type: mimeType }))
      }
      mediaRecorder.onerror = (e) => {
        if (progressInterval) clearInterval(progressInterval)
        audioContext.close()
        reject((e as Event & { error?: Error }).error || new Error('MediaRecorder error'))
      }

      // Abbruch: Aufnahme in Echtzeit sofort beenden statt bis zum Ende abzuspielen.
      stop = () => {
        if (progressInterval) clearInterval(progressInterval)
        mediaRecorder.onstop = null
        if (mediaRecorder.state !== 'inactive') mediaRecorder.stop()
        audioContext.close()
      }

      audioContext.resume().then(() => {
        mediaRecorder.start()
        source.start(0)
      })
      source.onended = () => {
        setTimeout(() => {
          if (mediaRecorder.state === 'recording') mediaRecorder.stop()
        }, 100)
      }
    } catch (error) {
      reject(error)
    }
  })
  return abortable(recording, signal, () => stop?.())
}

const audioBufferToWebM = (
  audioBuffer: AudioBuffer,
  onProgress: ProgressCallback = null,
  signal?: AbortSignal,
): Promise<Blob> => {
  if (typeof AudioEncoder !== 'undefined')
    return abortable(audioBufferToWebMFast(audioBuffer, onProgress), signal)
  return audioBufferToWebMFallback(audioBuffer, onProgress, signal)
}

/**
 * Erzeugt die Exportdatei aus `processedBuffer` (sonst `originalBuffer`). Liest die
 * Puffer nur (MP3: Kopie an den Worker), verändert die Datei in der Liste also nie.
 */
const getFileBlob = async (
  file: AudioFileData,
  format: string,
  onProgress: ProgressCallback = null,
  signal?: AbortSignal,
): Promise<ExportResult> => {
  throwIfAborted(signal)
  // Späte Fortschrittsmeldungen nach einem Abbruch ignorieren, sonst öffnet
  // setProgress das Overlay erneut.
  const userProgress = onProgress
  onProgress = userProgress
    ? (pct) => {
        if (!signal?.aborted) userProgress(pct)
      }
    : null
  const exportBuffer = file.processedBuffer || file.originalBuffer
  if (!exportBuffer) throw new Error('No audio data to export')

  const baseName = file.name.replace(/\.[^/.]+$/, '')

  if (format === 'mp3') {
    const left = exportBuffer.getChannelData(0)
    const right = exportBuffer.numberOfChannels > 1 ? exportBuffer.getChannelData(1) : left

    let worker: Worker | null = null
    const encoding = new Promise<Blob>((resolve, reject) => {
      worker = new Worker(new URL('../workers/mp3Worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = (e: MessageEvent<Mp3WorkerOutput>) => {
        if (e.data.progress !== undefined && onProgress) onProgress(e.data.progress)
        if (e.data.done && e.data.result) {
          worker?.terminate()
          resolve(new Blob([new Uint8Array(e.data.result)], { type: 'audio/mp3' }))
        }
      }
      worker.onerror = (err) => {
        worker?.terminate()
        reject(err)
      }
      const leftBuf = new Float32Array(left)
      const rightBuf = new Float32Array(right)
      worker.postMessage(
        {
          left: leftBuf,
          right: rightBuf,
          sampleRate: exportBuffer.sampleRate,
          kbps: CONSTANTS.MP3_KBPS,
          numChannels: exportBuffer.numberOfChannels,
        },
        [leftBuf.buffer, rightBuf.buffer],
      )
    })
    // Abbruch beendet den Worker sofort; die Kopien der Kanäle werden verworfen.
    const mp3Blob = await abortable(encoding, signal, () => worker?.terminate())
    return { blob: mp3Blob, filename: `${baseName}.mp3` }
  }

  if (format === 'webm') {
    const webmBlob = await audioBufferToWebM(exportBuffer, onProgress, signal)
    return { blob: webmBlob, filename: `${baseName}.webm` }
  }

  return { blob: bufferToWave(exportBuffer, 0, exportBuffer.length), filename: `${baseName}.wav` }
}

type SetStatus = (message: string, type?: StatusType) => void

const filenameFor = (file: AudioFileData, format: string): string => {
  const baseName = file.name.replace(/\.[^/.]+$/, '')
  const ext = format === 'mp3' ? 'mp3' : format === 'webm' ? 'webm' : 'wav'
  return `${baseName}.${ext}`
}

export const exportFile = async (
  file: AudioFileData,
  format: string,
  setLoadingMessage: (msg: string) => void,
  setStatus: SetStatus,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal,
): Promise<void> => {
  // Ask for the save location FIRST, while the click's user activation is still
  // valid — before the potentially long MP3/WebM conversion runs. On browsers
  // without the File System Access API this returns null and we fall back to a
  // classic download into the default folder.
  let handle: FileSystemFileHandle | null = null
  const pendingHandle = pickSaveFileHandle(filenameFor(file, format), format)
  if (pendingHandle) {
    try {
      handle = await pendingHandle
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') {
        setStatus(t('status.exportCancelled', { name: file.name }), 'info')
        return
      }
      // Any other picker error → fall back to a normal download.
      handle = null
    }
  }

  try {
    const { blob, filename } = await getFileBlob(
      file,
      format,
      (pct) => {
        onProgress?.(pct)
        if (format === 'mp3') setLoadingMessage(t('dsp.mp3Progress', { pct }))
        else if (format === 'webm') setLoadingMessage(t('dsp.webmProgress', { pct }))
      },
      signal,
    )
    // Nach einem Abbruch nichts mehr speichern oder herunterladen.
    throwIfAborted(signal)
    if (handle) {
      await writeBlobToFileHandle(handle, blob)
      setStatus(t('status.saved', { name: file.name }), 'success')
    } else {
      triggerDownload(blob, filename)
      setStatus(t('status.downloaded', { name: file.name }), 'success')
    }
  } catch (error) {
    if (isAbortError(error)) {
      setStatus(t('status.exportCancelled', { name: file.name }), 'info')
      return
    }
    console.error(`Error exporting ${file.name}:`, error)
    setStatus(t('status.exportError', { name: file.name }), 'error')
  }
}

/**
 * ZIP entry name that is not used yet: "Intro.wav", "Intro (2).wav", …
 * Compared case-insensitively, because Windows and macOS treat "intro.wav" and
 * "Intro.wav" as the same file when unpacking.
 */
export const uniqueEntryName = (filename: string, used: Set<string>): string => {
  const dot = filename.lastIndexOf('.')
  const base = dot > 0 ? filename.slice(0, dot) : filename
  const ext = dot > 0 ? filename.slice(dot) : ''
  let name = filename
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n})${ext}`
  used.add(name.toLowerCase())
  return name
}

export const exportAll = async (
  audioFiles: AudioFileData[],
  format: string,
  setProgress: (label: string, value: number) => void,
  setLoadingMessage: (msg: string) => void,
  setStatus: SetStatus,
  signal?: AbortSignal,
): Promise<void> => {
  const zipName = `audio-normalized-${new Date().toISOString().slice(0, 10)}.zip`

  // Ask for the save location FIRST, within the click's user activation, before
  // the long zipping work. Browsers without the picker fall back to a download.
  let handle: FileSystemFileHandle | null = null
  const pendingHandle = pickSaveFileHandle(zipName, 'zip')
  if (pendingHandle) {
    try {
      handle = await pendingHandle
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') {
        setStatus(t('status.zipCancelled'), 'info')
        return
      }
      handle = null
    }
  }

  const zip = new JSZip()
  const total = audioFiles.length
  const usedNames = new Set<string>()

  setProgress(t('dsp.export'), 0)

  try {
    for (let i = 0; i < total; i++) {
      const file = audioFiles[i]
      setLoadingMessage(t('dsp.processingFile', { name: file.name, index: i + 1, total }))

      const { blob, filename } = await getFileBlob(
        file,
        format,
        (pct) => {
          setProgress(t('dsp.export'), (i / total) * 100 + (pct / 100) * (100 / total))
          if (format === 'mp3')
            setLoadingMessage(t('dsp.mp3ProgressFile', { name: file.name, pct }))
          else if (format === 'webm')
            setLoadingMessage(t('dsp.webmProgressFile', { name: file.name, pct }))
        },
        signal,
      )

      zip.file(uniqueEntryName(filename, usedNames), blob)
      setProgress(t('dsp.export'), ((i + 1) / total) * 100)
    }

    setLoadingMessage(t('dsp.zipFinalizing'))
    const zipBlob = await abortable(
      zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        (meta) => {
          if (signal?.aborted) return
          setProgress(t('dsp.zip'), meta.percent)
          setLoadingMessage(t('dsp.zipProgress', { pct: Math.round(meta.percent) }))
        },
      ),
      signal,
    )
    // Nach einem Abbruch nichts mehr speichern oder herunterladen.
    throwIfAborted(signal)

    if (handle) {
      await writeBlobToFileHandle(handle, zipBlob)
      setStatus(t('status.zipSaved', { count: total }), 'success')
    } else {
      triggerDownload(zipBlob, zipName)
      setStatus(t('status.zipDownloaded', { count: total }), 'success')
    }
  } catch (error) {
    if (isAbortError(error)) {
      setStatus(t('status.zipCancelled'), 'info')
      return
    }
    console.error('Error creating ZIP:', error)
    setStatus(t('status.zipError'), 'error')
  }
}
