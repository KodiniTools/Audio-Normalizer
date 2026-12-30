/** Hero-Video der Startseite: Datei auf dem Webserver, Standbild, stummer Autostart. */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import de from '../src/locales/de.json'
import en from '../src/locales/en.json'
import {
  LANDING_VIDEO_URL,
  landingPosterSrc,
  shouldAutoplayLandingVideo,
} from '../src/utils/landingVideo'

const landing = readFileSync(join(__dirname, '..', 'src/views/LandingPage.vue'), 'utf8')

describe('Hero-Video', () => {
  it('nutzt die Datei unter /videos/ auf dem Webserver', () => {
    expect(LANDING_VIDEO_URL).toBe('/videos/audio-normalisierer-landingpage.mp4')
  })

  it('bildet die Standbild-URL mit und ohne Slash an der Basis', () => {
    expect(landingPosterSrc('/base/')).toBe('/base/normalizer-landingpage-poster.webp')
    expect(landingPosterSrc('/base')).toBe('/base/normalizer-landingpage-poster.webp')
  })

  it('startet nicht von selbst, wenn „Bewegung reduzieren“ eingestellt ist', () => {
    expect(shouldAutoplayLandingVideo(() => ({ matches: false }))).toBe(true)
    expect(shouldAutoplayLandingVideo(() => ({ matches: true }))).toBe(false)
  })

  it('läuft stumm in Schleife, ist bedienbar und ersetzt das Bild', () => {
    const hero = landing.slice(landing.indexOf('class="hero"'), landing.indexOf('id="features"'))
    const video = hero.slice(hero.indexOf('<video'), hero.indexOf('</video>'))
    for (const attr of ['muted', 'loop', 'playsinline', 'controls']) {
      expect(video, attr).toMatch(new RegExp(`\\n\\s+${attr}\\n`))
    }
    expect(hero).not.toContain('<img')
  })

  it('hat eine Beschreibung in DE und EN', () => {
    expect(de['hero-video-label']).toBeTruthy()
    expect(en['hero-video-label']).toBeTruthy()
  })
})
