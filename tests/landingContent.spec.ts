/**
 * Inhalte der Startseite: FAQ und strukturierte Daten bleiben synchron, die Texte
 * sprechen durchgehend in der Du-Form und kommen ohne Emojis aus.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import de from '../src/locales/de.json'
import en from '../src/locales/en.json'
import { LANDING_FAQS, RELATED_TOOLS, faqAnswerText } from '../src/data/landingContent'

const ROOT = join(__dirname, '..')
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8')
const landingVue = readFileSync(join(ROOT, 'src', 'views', 'LandingPage.vue'), 'utf8')
const deMessages: Record<string, string> = de
const enMessages: Record<string, string> = en
const tDe = (key: string) => deMessages[key] ?? ''

interface FaqEntity {
  name: string
  acceptedAnswer: { text: string }
}

describe('FAQ der Startseite', () => {
  it('hat für jede Frage und Antwort einen Text in DE und EN', () => {
    const keys = LANDING_FAQS.flatMap((faq) => [
      faq.questionKey,
      faq.answerKey,
      ...(faq.listKeys ?? []),
      ...(faq.closingKey ? [faq.closingKey] : []),
    ])
    for (const key of keys) {
      expect(deMessages[key], key).toBeTruthy()
      expect(enMessages[key], key).toBeTruthy()
    }
  })

  it('steht wortgleich in den strukturierten Daten (FAQPage) von index.html', () => {
    const blocks = [
      ...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ].map((m) => JSON.parse(m[1] ?? '{}') as { '@type': string; mainEntity?: FaqEntity[] })
    const faqPage = blocks.find((block) => block['@type'] === 'FAQPage')
    expect(faqPage?.mainEntity?.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(
      LANDING_FAQS.map((faq) => [tDe(faq.questionKey), faqAnswerText(faq, tDe)]),
    )
  })

  it('nennt LUFS-Richtwerte passend zu den Presets und die Ausgabeformate', () => {
    const lufs = faqAnswerText(LANDING_FAQS[2]!, tDe)
    for (const value of ['−14 LUFS', '−16 LUFS', '−19 LUFS', '−23 LUFS', '−1 dBTP']) {
      expect(lufs).toContain(value)
    }
    expect(tDe('faq2-a')).toMatch(/WAV, MP3 \(320 kbps\) oder WebM\/Opus/)
  })
})

describe('Texte', () => {
  it('sprechen im Deutschen durchgehend in der Du-Form', () => {
    const formal = Object.entries(deMessages).filter(([, text]) =>
      /\b(?:Sie|Ihnen|Ihre?[mnrs]?)\b/.test(text),
    )
    expect(formal.map(([key]) => key)).toEqual([])
  })

  it('der Startseite enthalten keine Emojis', () => {
    const emoji = /\p{Extended_Pictographic}/u
    expect(emoji.test(landingVue)).toBe(false)
    const keys = Object.keys(deMessages).filter((key) =>
      /^(?:hero|feature|step|faq|related)/.test(key),
    )
    for (const key of keys) {
      expect(emoji.test(deMessages[key] ?? ''), key).toBe(false)
      expect(emoji.test(enMessages[key] ?? ''), key).toBe(false)
    }
  })
})

describe('Verwandte Tools', () => {
  it('verlinkt Audio-Schneider, 19-Band Equalizer und Audio-Konverter', () => {
    expect(RELATED_TOOLS.map((tool) => tool.url)).toEqual([
      'https://kodinitools.com/audio-cutter/',
      'https://kodinitools.com/equaliser19/',
      'https://kodinitools.com/audiokonverter/',
    ])
  })
})

describe('Dekorative Symbole', () => {
  const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8')

  it('Startseite, Anleitung, Blog und Tool-Navigation kommen ohne Symbole aus', () => {
    for (const file of [
      'src/views/LandingPage.vue',
      'src/views/GuidePage.vue',
      'src/views/BlogPage.vue',
      'src/components/HeroNav.vue',
    ]) {
      const vue = read(file)
      expect(vue, file).not.toContain('lucide-vue-next')
      expect(vue, file).not.toMatch(/[←→]\s*(<\/|\{\{)/)
    }
  })

  it('beschriftete Buttons der App tragen kein zusätzliches Symbol', () => {
    for (const file of [
      'src/components/AppToolbar.vue',
      'src/components/HistoryMenu.vue',
      'src/components/PresetSelector.vue',
      'src/components/SendToPanel.vue',
      'src/components/AppDropZone.vue',
      'src/components/LoadingOverlay.vue',
    ]) {
      expect(read(file), file).not.toContain('lucide-vue-next')
    }
  })

  it('die Anleitung setzt keine Farbpunkte vor Tipp- und Hinweis-Labels', () => {
    expect(read('src/views/GuidePage.vue')).not.toMatch(/(tip|warning)-box strong::before/)
    expect(read('src/assets/kodini-guide-console.css')).not.toMatch(/strong::before/)
  })
})
