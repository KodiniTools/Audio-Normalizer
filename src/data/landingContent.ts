// Inhalte der Startseite ohne Vue-Abhängigkeit, damit Tests sie gegen die
// strukturierten Daten in index.html (FAQPage) prüfen können.

export interface LandingFaq {
  questionKey: string
  /** Einleitender Absatz der Antwort. */
  answerKey: string
  /** Optionale Aufzählung nach dem ersten Absatz. */
  listKeys?: readonly string[]
  /** Optionaler Schlussabsatz nach der Aufzählung. */
  closingKey?: string
}

export const LANDING_FAQS: readonly LandingFaq[] = [
  { questionKey: 'faq1-q', answerKey: 'faq1-a' },
  { questionKey: 'faq2-q', answerKey: 'faq2-a' },
  {
    questionKey: 'faq3-q',
    answerKey: 'faq3-a',
    listKeys: ['faq3-li1', 'faq3-li2', 'faq3-li3', 'faq3-li4'],
    closingKey: 'faq3-a2',
  },
  { questionKey: 'faq4-q', answerKey: 'faq4-a' },
  { questionKey: 'faq5-q', answerKey: 'faq5-a' },
  { questionKey: 'faq6-q', answerKey: 'faq6-a' },
  { questionKey: 'faq7-q', answerKey: 'faq7-a' },
]

/** Antwort als Fließtext (für die strukturierten Daten). */
export function faqAnswerText(faq: LandingFaq, t: (key: string) => string): string {
  return [faq.answerKey, ...(faq.listKeys ?? []), ...(faq.closingKey ? [faq.closingKey] : [])]
    .map(t)
    .join(' ')
}

/** Verwandte Audio-Tools am Seitenende. */
export const RELATED_TOOLS = [
  {
    url: 'https://kodinitools.com/audio-cutter/',
    titleKey: 'related1-title',
    descKey: 'related1-desc',
  },
  {
    url: 'https://kodinitools.com/equaliser19/',
    titleKey: 'related2-title',
    descKey: 'related2-desc',
  },
  {
    url: 'https://kodinitools.com/audiokonverter/',
    titleKey: 'related3-title',
    descKey: 'related3-desc',
  },
] as const
