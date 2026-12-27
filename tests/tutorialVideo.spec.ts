/**
 * Video-Tutorial der Startseite: Button unter den Funktionen, deutsches Video,
 * englische Untertitel nur bei englischer Oberfläche.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import de from '../src/locales/de.json'
import en from '../src/locales/en.json'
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

  it('steht im Funktionen-Abschnitt und lädt das Video erst auf Klick', () => {
    const features = landing.slice(landing.indexOf('id="features"'), landing.indexOf('id="steps"'))
    expect(features).toContain("t('tutorial-button')")
    expect(features).toContain('preload="none"')
    expect(features).toContain('aria-expanded')
  })

  it('der Link zur ausführlichen Anleitung unter den Schritten ist entfernt', () => {
    expect(landing).not.toContain('steps-guide-link')
    expect('steps-guide-link' in de).toBe(false)
    expect('steps-guide-link' in en).toBe(false)
  })
})
