// @vitest-environment jsdom
/**
 * Video-Tutorial der Startseite: Button unter den Funktionen, deutsches Video,
 * englische Untertitel nur bei englischer Oberfläche.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, type App } from 'vue'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import de from '../src/locales/de.json'
import en from '../src/locales/en.json'
import TutorialDialog from '../src/components/TutorialDialog.vue'
import {
  TUTORIAL_SUBTITLES_EN_URL,
  TUTORIAL_VIDEO_URL,
  applyTutorialSubtitles,
} from '../src/utils/tutorialVideo'

const landing = readFileSync(join(__dirname, '..', 'src/views/LandingPage.vue'), 'utf8')

describe('Tutorial-Video', () => {
  it('nutzt die Dateien unter /videos/ auf dem Webserver', () => {
    expect(TUTORIAL_VIDEO_URL).toBe('/videos/audio-normalizer.mp4')
    expect(TUTORIAL_SUBTITLES_EN_URL).toBe('/videos/audio-normalizer.en.vtt')
  })

  it('zeigt englische Untertitel nur bei englischer Oberfläche', () => {
    const tracks: { language: string; mode: TextTrackMode }[] = [
      { language: 'en', mode: 'disabled' },
    ]
    applyTutorialSubtitles(tracks, 'en')
    expect(tracks[0]?.mode).toBe('showing')
    applyTutorialSubtitles(tracks, 'de')
    expect(tracks[0]?.mode).toBe('disabled')
  })

  it('lässt fremde Spuren und eine leere Liste unberührt', () => {
    const tracks: { language: string; mode: TextTrackMode }[] = [{ language: 'fr', mode: 'hidden' }]
    applyTutorialSubtitles(tracks, 'en')
    expect(tracks[0]?.mode).toBe('hidden')
    expect(() => applyTutorialSubtitles([], 'en')).not.toThrow()
  })

  it('hat einen beschrifteten Button in DE und EN', () => {
    expect(de['tutorial-button']).toBe('Tutorials DE/EN')
    expect(en['tutorial-button']).toBe('Tutorials DE/EN')
    expect(de['tutorial-video-label']).toBeTruthy()
    expect(en['tutorial-video-label']).toBeTruthy()
  })

  it('der Button steht im Funktionen-Abschnitt und öffnet das Fenster', () => {
    const features = landing.slice(landing.indexOf('id="features"'), landing.indexOf('id="steps"'))
    expect(features).toContain("t('tutorial-button')")
    expect(features).toContain('aria-haspopup="dialog"')
    expect(features).toContain('<TutorialDialog')
  })

  it('der Link zur ausführlichen Anleitung unter den Schritten ist entfernt', () => {
    expect(landing).not.toContain('steps-guide-link')
    expect('steps-guide-link' in de).toBe(false)
    expect('steps-guide-link' in en).toBe(false)
  })
})

describe('Tutorial-Fenster', () => {
  let app: App
  let host: HTMLDivElement
  let dialog: HTMLDialogElement
  let openDialog: () => Promise<void>
  const play = vi.fn(() => Promise.resolve())
  const pause = vi.fn()

  beforeEach(() => {
    // jsdom kennt weder showModal/close noch Medienwiedergabe.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
    play.mockClear()
    pause.mockClear()

    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp(TutorialDialog)
    const vm = app.mount(host) as unknown as { open: () => Promise<void> }
    openDialog = () => vm.open()
    dialog = host.querySelector('dialog') as HTMLDialogElement
  })

  afterEach(() => {
    app.unmount()
    host.remove()
    vi.restoreAllMocks()
  })

  it('ist zu Beginn geschlossen und lädt das Video nicht vor', () => {
    expect(dialog.open).toBe(false)
    expect(host.querySelector('video')?.getAttribute('preload')).toBe('none')
  })

  it('öffnet, startet das Video und sperrt das Scrollen der Seite', async () => {
    await openDialog()
    expect(dialog.open).toBe(true)
    expect(play).toHaveBeenCalledOnce()
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  it('der Schliessen-Button schliesst, pausiert und gibt das Scrollen frei', async () => {
    await openDialog()
    host.querySelector<HTMLButtonElement>('.tutorial-close')?.click()
    expect(dialog.open).toBe(false)
    expect(pause).toHaveBeenCalled()
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('schliesst beim Klick neben das Fenster, nicht beim Klick hinein', async () => {
    await openDialog()
    host.querySelector<HTMLElement>('.tutorial-window')?.click()
    expect(dialog.open).toBe(true)
    dialog.click()
    expect(dialog.open).toBe(false)
  })
})
