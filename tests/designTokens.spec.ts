/**
 * Regressionsschutz für die Design-Tokens der Oberfläche.
 *
 * Portiert aus KodiniTools/Collage-Maker (src/tests/designTokens.spec.ts und
 * buttonContrast.spec.ts). Dort prüfen die Tests Tailwind-Klassen; der Audio
 * Normalizer schreibt plain CSS, deshalb prüfen sie hier die Deklarationen in
 * src/assets/*.css und in den <style>-Blöcken aller Vue-Komponenten:
 *
 * - nur --ds-*-Variablen (plus wenige lokale Hilfsvariablen), alle definiert,
 * - keine festen Farbwerte; Gradients nur für das definierte Etappe-1-Layout,
 * - kein Blur, keine Hover-Transforms, Schatten nur über Tokens,
 * - nur Token-Radien, -Dauern und -Schriftgrade,
 * - Gold-Flächen tragen immer --ds-on-accent als Textfarbe,
 * - Supreme wird ausschließlich als Regular (400) gebündelt geladen.
 */
import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseBlock } from './design-system/tokenTestUtils'

const ROOT = join(__dirname, '..')
const SRC = join(ROOT, 'src')

interface CssSource {
  file: string
  css: string
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const files = walk(SRC)
const vueFiles = files.filter((file) => file.endsWith('.vue'))
const tokensCss = readFileSync(join(SRC, 'design-system', 'tokens-v2.css'), 'utf8')
const definedTokens = new Set(Object.keys(parseBlock(tokensCss, ':root', 'tokens-v2.css')))

/** CSS aller Stylesheets und <style>-Blöcke außer der Token-Datei selbst. */
const sources: CssSource[] = [
  ...files
    .filter((file) => file.endsWith('.css') && !file.includes('design-system'))
    .map((file) => ({ file, css: readFileSync(file, 'utf8') })),
  ...vueFiles.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => ({
      file,
      css: m[1] ?? '',
    })),
  ),
].map(({ file, css }) => ({ file, css: css.replace(/\/\*[\s\S]*?\*\//g, '') }))

/** Alle Deklarationen als "datei: eigenschaft: wert". */
const declarations = sources.flatMap(({ file, css }) =>
  [...css.matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)].map((m) => ({
    file: relative(ROOT, file),
    property: m[1] ?? '',
    value: (m[2] ?? '').replace(/\s+/g, ' ').trim(),
  })),
)

/** Alle innersten Regeln (Selektor + Körper), auch innerhalb von @media. */
const rules = sources.flatMap(({ file, css }) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    file: relative(ROOT, file),
    selector: (m[1] ?? '').replace(/\s+/g, ' ').trim(),
    body: m[2] ?? '',
  })),
)

const show = (d: { file: string; property: string; value: string }) =>
  `${d.file}: ${d.property}: ${d.value}`

/** Lokale Hilfsvariablen von Komponenten (Statusfarbe des Toasts, Fortschritt des Players). */
const LOCAL_VARS = new Set(['--toast-accent', '--pb-progress'])
const LAYOUT_FILE = join('src', 'assets', 'kodini-layout-stage1.css')
/** Konsole der App-Ansicht (Look des MP3 Konverters): eigene Schatten und der Radius xl. */
const CONSOLE_FILE = join('src', 'assets', 'kodini-console-stage5.css')
/** Anleitung im Konsolen-Look: dieselben Ausnahmen, Regeln auf .guide-page.console-look begrenzt. */
const GUIDE_CONSOLE_FILE = join('src', 'assets', 'kodini-guide-console.css')
/** Konsolen-Dateien und der Bereich, auf den jede ihrer Regeln begrenzt ist. */
const CONSOLE_SCOPES = new Map([
  [CONSOLE_FILE, '.audio-app.console-look'],
  [GUIDE_CONSOLE_FILE, '.guide-page.console-look'],
])
/** Hellgoldene Buttons: einzige Quelle für Farbe, Zustände und Fokus aller Buttons. */
const GOLD_BUTTONS_FILE = join('src', 'assets', 'kodini-buttons-gold.css')
const CONSOLE_SHADOWS = new Set(['var(--ds-console-shadow)', 'var(--ds-console-inset)'])
/** Lokale Layout-Hilfsvariablen der Etappe-1-Datei (Breite, Seitenabstand). */
const LAYOUT_VARS = new Set(['--normalizer-layout-width', '--normalizer-gutter'])
const LAYOUT_GRADIENTS = new Set([
  'radial-gradient(ellipse at 85% 0%, var(--ds-glow-cyan), transparent 68%), radial-gradient(ellipse at 12% 0%, var(--ds-glow-blue), transparent 62%)',
  'linear-gradient(150deg, var(--ds-surface-1), var(--ds-surface-0))',
  'linear-gradient(145deg, var(--ds-surface-1), var(--ds-surface-0))',
])

function isLocalVariable(file: string, name: string): boolean {
  return LOCAL_VARS.has(name) || (file === LAYOUT_FILE && LAYOUT_VARS.has(name))
}

describe('Variablen', () => {
  it('nutzen nur --ds-* und die lokalen Hilfsvariablen (keine alte Palette)', () => {
    const offenders = declarations.flatMap((d) =>
      [...d.value.matchAll(/var\((--[\w-]+)/g)]
        .map((m) => m[1] ?? '')
        .filter((name) => !name.startsWith('--ds-') && !isLocalVariable(d.file, name))
        .map((name) => `${show(d)} (${name})`),
    )
    expect(offenders).toEqual([])
  })

  it('deklarieren außerhalb der Token-Datei keine eigenen Custom Properties', () => {
    const offenders = declarations.filter(
      (d) => d.property.startsWith('--') && !isLocalVariable(d.file, d.property),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('referenzieren nur definierte --ds-*-Tokens', () => {
    const undefinedVars = declarations.flatMap((d) =>
      [...d.value.matchAll(/var\((--ds-[\w-]+)/g)]
        .map((m) => m[1] ?? '')
        .filter((name) => !definedTokens.has(name))
        .map((name) => `${show(d)} (${name})`),
    )
    expect(undefinedVars).toEqual([])
  })
})

describe('Farben und Effekte', () => {
  it('enthalten keine festen Farbwerte (nur der Overlay-Scrim ist erlaubt)', () => {
    const color = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:white|black)\b/i
    const scrim = 'rgba(0, 0, 0, 0.6)'
    const offenders = declarations.filter((d) => color.test(d.value) && d.value !== scrim)
    expect(offenders.map(show)).toEqual([])
  })

  it('erlauben Gradients nur im Layout und im Player-Fortschritt', () => {
    const offenders = declarations.filter(
      (d) =>
        /gradient\(/.test(d.value) &&
        !d.value.includes('var(--pb-progress') &&
        !(
          d.file === LAYOUT_FILE &&
          /^background(?:-image)?$/.test(d.property) &&
          LAYOUT_GRADIENTS.has(d.value)
        ),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('nutzen keinen Blur und keine Helligkeitsfilter', () => {
    const offenders = declarations.filter(
      (d) =>
        d.property === 'backdrop-filter' ||
        (d.property === 'filter' &&
          !d.value.includes('saturate(100%)') &&
          !(
            d.file === GOLD_BUTTONS_FILE &&
            /^(?:var\(--ds-gold-btn-icon-outline\)|none)$/.test(d.value)
          )),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('setzen Schatten nur über Overlay- und Fokus-Token', () => {
    const allowed = new Set([
      'var(--ds-shadow-overlay)',
      'var(--ds-focus-ring)',
      'inset 0 0 0 2px var(--ds-accent)',
      'var(--ds-gold-btn-selected)',
      'none',
    ])
    const offenders = declarations.filter(
      (d) =>
        d.property === 'box-shadow' &&
        !allowed.has(d.value) &&
        !(CONSOLE_SCOPES.has(d.file) && CONSOLE_SHADOWS.has(d.value)),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('ändern bei Hover nie die Größe oder Position', () => {
    const offenders = rules.filter(
      (r) => r.selector.includes(':hover') && /\btransform\s*:/.test(r.body),
    )
    expect(offenders.map((r) => `${r.file}: ${r.selector}`)).toEqual([])
  })

  it('nutzen Gold nicht als Schriftfarbe für Text (Light-Theme nur ~2,6:1)', () => {
    // Erlaubt: Icons, Deko-Pseudoelemente, kurzzeitiges Hover, die Pill auf der Gold-Fläche.
    const allowed = /icon|cover|count-pill|::?before|::?after|:hover/
    const offenders = rules.filter(
      (r) => /(?:^|[\s;])color\s*:\s*var\(--ds-accent\)/.test(r.body) && !allowed.test(r.selector),
    )
    expect(offenders.map((r) => `${r.file}: ${r.selector}`)).toEqual([])
  })

  it('setzen auf gefüllten Gold-Flächen (--ds-accent-fill) immer --ds-on-accent als Textfarbe', () => {
    const offenders = rules.filter(
      (r) =>
        /background(?:-color)?\s*:\s*var\(--ds-accent-fill\)/.test(r.body) &&
        !/(?:^|[\s;])color\s*:\s*var\(--ds-on-accent\)/.test(r.body),
    )
    expect(offenders.map((r) => `${r.file}: ${r.selector}`)).toEqual([])
  })

  it('nutzen --ds-accent als Fläche nur ohne Text (Daumen, Füllbalken), Text braucht --ds-accent-fill', () => {
    const offenders = rules.filter(
      (r) =>
        /background(?:-color)?\s*:\s*var\(--ds-accent(?:-hover)?\)/.test(r.body) &&
        (!/thumb|fill/.test(r.selector) ||
          /(?:^|[\s;])color\s*:\s*var\(--ds-on-accent\)/.test(r.body)),
    )
    expect(offenders.map((r) => `${r.file}: ${r.selector}`)).toEqual([])
  })
})

/** Selektorliste an Kommas außerhalb von Klammern trennen (:is(a, b) bleibt ganz). */
function topLevelParts(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const char of selector) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ',' && depth === 0) {
      parts.push(current)
      current = ''
    } else current += char
  }
  return [...parts, current]
}

describe('Konsole der App-Ansicht', () => {
  it('begrenzt jede Regel auf .audio-app.console-look bzw. .guide-page.console-look', () => {
    const offenders = rules.filter((r) => {
      const scope = CONSOLE_SCOPES.get(r.file)
      return (
        scope !== undefined &&
        !r.selector.startsWith('@') &&
        !topLevelParts(r.selector).every((part) => part.includes(scope))
      )
    })
    expect(offenders.map((r) => r.selector)).toEqual([])
  })

  it('nutzt --ds-console-*-Tokens nur in den Konsolen-Dateien', () => {
    const offenders = declarations.filter(
      (d) => d.value.includes('var(--ds-console-') && !CONSOLE_SCOPES.has(d.file),
    )
    expect(offenders.map(show)).toEqual([])
  })
})

describe('Form, Motion, Typografie', () => {
  it('nutzen nur die Token-Radien (plus 50 % für Kreise)', () => {
    const offenders = declarations.filter(
      (d) =>
        d.property === 'border-radius' &&
        !/^(?:var\(--ds-radius-(?:sm|md|lg|full)\)|50%|0)$/.test(d.value) &&
        !(CONSOLE_SCOPES.has(d.file) && d.value === 'var(--ds-radius-xl)'),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('nutzen in Transitions nur die Token-Dauern', () => {
    const offenders = declarations.filter(
      (d) => d.property === 'transition' && /\d(?:ms|s)\b/.test(d.value),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('nutzen die Token-Skala für Schriftgrössen und die definierte Hero-Grösse', () => {
    const offenders = declarations.filter(
      (d) =>
        d.property === 'font-size' &&
        !(d.file === LAYOUT_FILE && d.value === 'clamp(2.25rem, 5.25vw, 4.5rem)') &&
        !/^var\(--ds-text-(?:xs|sm|md|lg|xl|2xl|3xl)\)(?: !important)?$/.test(d.value),
    )
    expect(offenders.map(show)).toEqual([])
  })

  it('nutzen nur Token-Gewichte (außer den physischen Gewichten in @font-face)', () => {
    const offenders = rules
      .filter((r) => !r.selector.endsWith('@font-face'))
      .flatMap((r) =>
        [...r.body.matchAll(/font-weight\s*:\s*([^;]+);/g)]
          .map((m) => (m[1] ?? '').trim())
          .filter((value) => !/^var\(--ds-weight-\w+\)$/.test(value))
          .map((value) => `${r.file}: ${r.selector}: ${value}`),
      )
    expect(offenders).toEqual([])
  })
})

describe('Vue-Templates', () => {
  it('enthalten keine Tailwind-Reste (dark:, Gradients, Standardfarben)', () => {
    const pattern =
      /\bdark:|\bbg-gradient-to-\w+|\b(?:bg|text|border|from|to)-(?:slate|gray|blue|purple|red|green)-\d{2,3}\b|\bbg-white\/\d+/
    const hits = vueFiles.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          pattern.test(line) ? [`${relative(ROOT, file)}:${index + 1}`] : [],
        ),
    )
    expect(hits).toEqual([])
  })
})

describe('UI-Schrift Supreme', () => {
  const stylesCss = readFileSync(join(SRC, 'assets', 'styles.css'), 'utf8')
  const faces = (stylesCss.match(/@font-face\s*{[^}]*}/g) ?? []).filter((face) =>
    /font-family:\s*'Supreme'/.test(face),
  )

  it('deklariert genau ein @font-face: Supreme Regular (400) aus dem Bundle', () => {
    expect(faces).toHaveLength(1)
    const face = faces[0] ?? ''
    expect(face).toMatch(/font-weight:\s*400\b/)
    expect(face).toContain("url('./fonts/Supreme-Regular.woff2')")
    expect(existsSync(join(SRC, 'assets', 'fonts', 'Supreme-Regular.woff2'))).toBe(true)
  })

  it('bündelt keine weiteren Schriftschnitte und setzt alle Gewichts-Tokens auf 400', () => {
    expect(readdirSync(join(SRC, 'assets', 'fonts'))).toEqual(['Supreme-Regular.woff2'])
    const weights = [...tokensCss.matchAll(/--ds-weight-[\w-]+:\s*(\d+)/g)].map((m) => m[1])
    expect(weights.length).toBeGreaterThanOrEqual(4)
    expect(new Set(weights)).toEqual(new Set(['400']))
    expect(stylesCss).toMatch(/body \{[^}]*font-synthesis: none/)
  })

  it('setzt Schrift und Grundgröße des Body aus den Tokens', () => {
    expect(stylesCss).toMatch(/body \{[^}]*font-family: var\(--ds-font-sans\)/)
    expect(stylesCss).toMatch(/body \{[^}]*font-size: var\(--ds-text-lg\)/)
  })

  it('markiert die aktive Sprache der SSI-Navigation nach den pauschalen Partial-Regeln', () => {
    const rule = stylesCss.match(/[^{}]*\.global-nav-lang-btn\.active\s*\{[^}]*\}/)?.[0] ?? ''
    expect(rule).toContain('background: var(--ds-gold-btn-bg) !important')
    expect(rule).toContain('color: var(--ds-gold-btn-text) !important')
    expect(rule).toContain('text-shadow: var(--ds-gold-btn-text-outline) !important')
    // Gleicher Vorspann wie die Textfarben-Regel der Partials, sonst verliert die Markierung.
    expect(rule).toContain(':not(#app):not(script)')
    const generic = stylesCss.lastIndexOf('color: var(--ds-text) !important')
    expect(generic).toBeGreaterThan(-1)
    expect(stylesCss.indexOf('.global-nav-lang-btn.active')).toBeGreaterThan(generic)
  })

  it('verweist auf keine Schriftdatei außerhalb des Bundles (/fonts/…)', () => {
    expect(stylesCss).not.toMatch(/url\(['"]?\/fonts\//)
  })
})
