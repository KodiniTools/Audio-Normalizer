import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLOG_POST_URL, measureFrameHeight } from '../src/utils/blogEmbed'

type FrameLike = Parameters<typeof measureFrameHeight>[0]

const frameWith = (doc: unknown): FrameLike => ({ contentDocument: doc as Document | null })

describe('blogEmbed', () => {
  it('bettet den Beitrag „Audio normalisieren“ ein', () => {
    expect(BLOG_POST_URL).toBe('https://kodinitools.com/blog/audio-normalisieren/')
  })

  it('liefert die größere Inhaltshöhe von html und body', () => {
    const doc = { documentElement: { scrollHeight: 2400 }, body: { scrollHeight: 2350 } }
    expect(measureFrameHeight(frameWith(doc))).toBe(2400)
  })

  it('liefert null ohne lesbares Dokument (fremder Ursprung)', () => {
    expect(measureFrameHeight(frameWith(null))).toBeNull()
  })

  it('liefert null, wenn der Zugriff wirft (SecurityError)', () => {
    const frame = {
      get contentDocument(): Document | null {
        throw new Error('SecurityError')
      },
    }
    expect(measureFrameHeight(frame)).toBeNull()
  })

  it('liefert null bei Höhe 0 (Dokument noch leer)', () => {
    const doc = { documentElement: { scrollHeight: 0 }, body: null }
    expect(measureFrameHeight(frameWith(doc))).toBeNull()
  })

  it('reicht Autoplay und Vollbild an das YouTube-Video im Beitrag weiter', () => {
    const vue = readFileSync(join(__dirname, '../src/views/BlogPage.vue'), 'utf8')
    const iframe = vue.match(/<iframe[\s\S]*?<\/iframe>/)?.[0] ?? ''
    expect(iframe).toMatch(/\ballow="[^"]*\bautoplay\b[^"]*\bfullscreen\b[^"]*"/)
    expect(iframe).toMatch(/\ballowfullscreen\b/)
  })
})
