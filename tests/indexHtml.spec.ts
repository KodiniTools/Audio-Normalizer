/**
 * Regressionsschutz für die Ladeperformance von index.html (PageSpeed Mobile):
 * keine render-blockierenden Fremd-Stylesheets, Schrift- und LCP-Bild-Preloads
 * zeigen auf vorhandene Dateien.
 */
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANDING_POSTER_FILE } from '../src/utils/landingVideo'

const ROOT = join(__dirname, '..')
const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
const head = html.slice(0, html.indexOf('</head>')).replace(/<noscript>[\s\S]*?<\/noscript>/g, '')

describe('index.html', () => {
  it('lädt Font Awesome nicht render-blockierend', () => {
    const links = [...head.matchAll(/<link[^>]*fontawesome[^>]*>/g)].map((m) => m[0])
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      expect(link).toMatch(/media="print"/)
      expect(link).toMatch(/onload="this\.media ?= ?'all'"/)
    }
  })

  it('lädt vorab nur vorhandene Supreme-Schriften (mit crossorigin)', () => {
    const fonts = [...head.matchAll(/<link[^>]*as="font"[^>]*>/g)].map((m) => m[0])
    expect(fonts.length).toBeGreaterThan(0)
    for (const link of fonts) {
      const href = link.match(/href="([^"]+)"/)?.[1] ?? ''
      expect(existsSync(join(ROOT, href))).toBe(true)
      expect(link).toMatch(/\bcrossorigin\b/)
    }
  })

  it('lädt das Standbild des Hero-Videos vor, das die Startseite nutzt', () => {
    expect(head).toContain(`'${LANDING_POSTER_FILE}'`)
    expect(existsSync(join(ROOT, 'public', LANDING_POSTER_FILE))).toBe(true)
  })

  it('lädt keinen Google Tag Manager und kein Tracking (nur Search Console)', () => {
    expect(html).not.toMatch(/googletagmanager|GTM-|gtag\(|dataLayer|google-analytics/)
  })
})
