// Titel und Beschreibung je Route und Sprache, ohne Laufzeit-Abhängigkeiten (kein Vue,
// kein DOM), damit auch der Build (vite.config.js) sie importieren kann.
import type { Locale } from '../utils/localeUrl'
import de from '../locales/de.json'
import en from '../locales/en.json'

const LOCALES = { de, en } as const
/** H1 je Sprache aus den Locale-Dateien (dieselben Schlüssel wie die Ansichten). */
const h1Of = (key: keyof typeof de): Record<Locale, string> => ({
  de: LOCALES.de[key],
  en: LOCALES.en[key],
})

export const SITE_ORIGIN = 'https://kodinitools.com'
export const BASE_PATH = '/audionormalisierer'

export interface RouteSeo {
  title: Record<Locale, string>
  description: Record<Locale, string>
  /** H1 der Seite; steht schon im HTML, bevor die App startet (siehe localizeHtml). */
  h1: Record<Locale, string>
  /** Absolute path on the site (already includes the deploy base). */
  canonicalPath: string
}

// Per-route, per-language metadata. Keyed by route name.
export const ROUTE_SEO: Record<string, RouteSeo> = {
  landing: {
    title: {
      de: 'Audio Lautstärke normalisieren online – LUFS | KodiniTools',
      en: 'Normalize Audio Online – LUFS Loudness Normalizer | KodiniTools',
    },
    description: {
      de: 'Audio Lautstärke normalisieren, kostenlos und ohne Upload im Browser: MP3 gleich laut machen nach EBU R128/LUFS, RMS oder Peak. Export als WAV, MP3, WebM.',
      en: 'Normalize audio online for free with no upload: make MP3 files the same volume with EBU R128/LUFS, RMS or Peak. Batch processing, export to WAV, MP3 and WebM.',
    },
    h1: h1Of('hero-title'),
    canonicalPath: `${BASE_PATH}/`,
  },
  app: {
    title: {
      de: 'Audio normalisieren – Audio Normalizer App (EBU R128, RMS, Peak)',
      en: 'Normalize Audio – Audio Normalizer App (EBU R128, RMS, Peak)',
    },
    description: {
      de: 'Laden Sie Ihre Audiodateien und normalisieren Sie sie nach EBU R128, RMS oder Peak – mit Plattform-Presets, Rauschunterdrückung und Export als WAV, MP3 & WebM. Lokal im Browser.',
      en: 'Load your audio files and normalize them with EBU R128, RMS or Peak – including platform presets, noise reduction and export to WAV, MP3 & WebM. All local in your browser.',
    },
    h1: h1Of('app.title'),
    canonicalPath: `${BASE_PATH}/app`,
  },
  guide: {
    title: {
      de: 'Anleitung – Audio Normalizer: EBU R128, LUFS & Peak erklärt',
      en: 'Guide – Audio Normalizer: EBU R128, LUFS & Peak Explained',
    },
    description: {
      de: 'Schritt-für-Schritt-Anleitung zur Audio-Normalisierung: RMS, Peak und EBU R128 (LUFS) verstehen, richtige Zielwerte für Streaming, Podcast & Broadcast wählen und Dateien exportieren.',
      en: 'Step-by-step guide to audio normalization: understand RMS, Peak and EBU R128 (LUFS), pick the right targets for streaming, podcast & broadcast, and export your files.',
    },
    h1: h1Of('guide-title'),
    canonicalPath: `${BASE_PATH}/anleitung`,
  },
}

/**
 * Englische Sprachfassungen, die der Build neben dist/index.html schreibt (vite.config.js).
 * `file` ist der Dateiname in dist/, `route` der Schlüssel in ROUTE_SEO. Unterseiten heißen
 * wie ihr Pfad (/app -> app.en.html), damit nginx sie für `?lang=en` per map findet.
 */
export const EN_PAGES: ReadonlyArray<{ file: string; route: string }> = [
  { file: 'index.en.html', route: 'landing' },
  { file: 'app.en.html', route: 'app' },
  { file: 'anleitung.en.html', route: 'guide' },
]

/**
 * Deutsche Unterseiten mit eigenem Head (Titel, Description, Canonical auf sich selbst).
 * Ohne diese Datei liefert nginx die index.html der Startseite aus, deren Canonical auf
 * /audionormalisierer/ zeigt. nginx liefert sie per map für den Pfad ohne ?lang aus.
 */
export const DE_PAGES: ReadonlyArray<{ file: string; route: string }> = [
  { file: 'anleitung.html', route: 'guide' },
]
