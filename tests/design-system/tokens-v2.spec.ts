/**
 * Tokens v2 (--ds-*): portiert aus KodiniTools/Collage-Maker
 * (src/design-system/__tests__/tokens-v2.spec.ts). Die Tailwind-Prüfung des
 * Originals entfällt (der Audio Normalizer nutzt kein Tailwind); an ihre Stelle
 * tritt die Prüfung, dass styles.css die Tokens als Erstes importiert und dass
 * jede referenzierte --ds-*-Variable definiert ist (designTokens.spec.ts).
 */
import { describe, expect, it } from 'vitest'
import tokens from '../../src/design-system/tokens-v2.json'
import {
  breakpointsV2,
  colorCssVarV2,
  colorTokenV2,
  controlSizesV2,
  cssVarV2,
  themeColorsV2,
} from '../../src/design-system/tokens-v2'
import {
  collectTokens,
  contrastRatio,
  normalize,
  parseBlock,
  readRelative,
  type TokenLeaf,
} from './tokenTestUtils'

const base = import.meta.url
const v2Css = readRelative(base, '../../src/design-system/tokens-v2.css')
const stylesCss = readRelative(base, '../../src/assets/styles.css')

const rootBlock = parseBlock(v2Css, ':root', 'tokens-v2.css')
const lightBlock = parseBlock(v2Css, '.light-theme', 'tokens-v2.css')
const dataThemeLightBlock = parseBlock(v2Css, ":root[data-theme='light']", 'tokens-v2.css')
const allTokens = collectTokens(tokens)
const withCss = allTokens.filter(
  (token): token is TokenLeaf & { cssVar: string } => token.cssVar !== undefined,
)

const THEMES = ['dark', 'light'] as const
const TEXT_TOKENS = ['text', 'text2', 'text3'] as const
const SURFACE_TOKENS = ['surface0', 'surface1', 'surface2'] as const
const STATUS_TOKENS = ['success', 'warning', 'danger', 'info', 'link'] as const
const AA = 4.5

describe('tokens-v2.json ↔ tokens-v2.css', () => {
  it('definiert jedes Token mit CSS-Variable im passenden Block mit identischem Wert', () => {
    expect(withCss.length).toBeGreaterThan(80)
    const mismatches = withCss.flatMap((token) => {
      const block = token.path.includes('light') ? lightBlock : rootBlock
      const actual = block[token.cssVar]
      const expected = normalize(token.value)
      return actual === expected
        ? []
        : [`${token.path} (${token.cssVar}): css=${actual} json=${expected}`]
    })
    expect(mismatches).toEqual([])
  })

  it('hat in :root keine Variable ohne JSON-Eintrag', () => {
    const declared = new Set(withCss.map((token) => token.cssVar))
    expect(Object.keys(rootBlock).filter((variable) => !declared.has(variable))).toEqual([])
  })

  it('hat für Dark und Light dieselben Farb- und Effekt-Tokens', () => {
    expect(Object.keys(tokens.color.light).sort()).toEqual(Object.keys(tokens.color.dark).sort())
    expect(Object.keys(tokens.effect.light).sort()).toEqual(Object.keys(tokens.effect.dark).sort())
  })

  it('spiegelt html[data-theme=light] vollständig aus .light-theme', () => {
    expect(dataThemeLightBlock).toEqual(lightBlock)
  })

  it('deklariert Composite-Tokens mit var(--ds-…) auch in .light-theme', () => {
    const composites = Object.entries(rootBlock).filter(([, value]) => value.includes('var(--ds-'))
    expect(composites.length).toBeGreaterThan(0)
    const missingInLight = composites
      .filter(([variable]) => lightBlock[variable] === undefined)
      .map(([variable]) => variable)
    expect(missingInLight).toEqual([])
  })
})

describe('Namespace und Einbindung', () => {
  it('nutzt ausschließlich --ds-* Variablen', () => {
    const variables = [...Object.keys(rootBlock), ...Object.keys(lightBlock)]
    expect(variables.filter((variable) => !variable.startsWith('--ds-'))).toEqual([])
  })

  it('wird in styles.css als erste Regel importiert', () => {
    const withoutComments = stylesCss.replace(/\/\*[\s\S]*?\*\//g, '').trim()
    expect(withoutComments.startsWith("@import '../design-system/tokens-v2.css';")).toBe(true)
  })

  it('wird von main.ts über styles.css geladen', () => {
    const mainTs = readRelative(base, '../../src/main.ts')
    expect(mainTs).toContain("import './assets/styles.css'")
  })
})

describe('Kontrast (WCAG AA, mindestens 4.5:1)', () => {
  it.each(THEMES)('%s: Text 1–3 auf Fläche 0–2', (theme) => {
    const colors = themeColorsV2(theme)
    const failures = TEXT_TOKENS.flatMap((text) =>
      SURFACE_TOKENS.flatMap((surface) => {
        const ratio = contrastRatio(colors[text], colors[surface])
        return ratio >= AA ? [] : [`${text} auf ${surface}: ${ratio.toFixed(2)}`]
      }),
    )
    expect(failures).toEqual([])
  })

  it.each(THEMES)('%s: Text auf gefüllter Goldfläche und deren Hover', (theme) => {
    const colors = themeColorsV2(theme)
    expect(contrastRatio(colors.onAccent, colors.accentFill)).toBeGreaterThanOrEqual(AA)
    expect(contrastRatio(colors.onAccent, colors.accentFillHover)).toBeGreaterThanOrEqual(AA)
  })

  it.each(THEMES)('%s: Gold-Füllung als Schrift auf der hellen Zähl-Pill', (theme) => {
    const colors = themeColorsV2(theme)
    expect(contrastRatio(colors.accentFill, colors.onAccent)).toBeGreaterThanOrEqual(AA)
  })

  it.each(THEMES)('%s: Status- und Linkfarben als Text auf Panel', (theme) => {
    const colors = themeColorsV2(theme)
    const failures = STATUS_TOKENS.flatMap((status) => {
      const ratio = contrastRatio(colors[status], colors.surface1)
      return ratio >= AA ? [] : [`${status} auf surface1: ${ratio.toFixed(2)}`]
    })
    expect(failures).toEqual([])
  })

  it.each(THEMES)('%s: Hero-Unterzeile als Text auf Fläche 0–2', (theme) => {
    const colors = themeColorsV2(theme)
    const failures = SURFACE_TOKENS.flatMap((surface) => {
      const ratio = contrastRatio(colors.headingAccent, colors[surface])
      return ratio >= AA ? [] : [`headingAccent auf ${surface}: ${ratio.toFixed(2)}`]
    })
    expect(failures).toEqual([])
  })

  it.each(THEMES)('%s: Hero-Titel (Gold und Blau) als Text auf Fläche 0–2', (theme) => {
    const colors = themeColorsV2(theme)
    const failures = (['heroTitle', 'heroTitleBlue'] as const).flatMap((title) =>
      SURFACE_TOKENS.flatMap((surface) => {
        const ratio = contrastRatio(colors[title], colors[surface])
        return ratio >= AA ? [] : [`${title} auf ${surface}: ${ratio.toFixed(2)}`]
      }),
    )
    expect(failures).toEqual([])
  })
})

describe('Konsole der App-Ansicht (WCAG AA)', () => {
  const stops = (block: Record<string, string>, name: string) =>
    block[name]?.match(/#[0-9a-f]{6}/gi) ?? []

  it.each([
    ['dark', 'dark', rootBlock],
    ['light', 'light', lightBlock],
  ] as const)('%s: Konsolentext auf allen Konsolenflächen', (_name, theme, block) => {
    const colors = themeColorsV2(theme)
    const surfaces = [
      ...stops(block, '--ds-console-bg'),
      ...stops(block, '--ds-console-screen'),
      ...stops(block, '--ds-console-btn'),
      ...stops(block, '--ds-console-btn-hover'),
      colors.consoleLcd,
    ]
    expect(surfaces.length).toBeGreaterThanOrEqual(9)
    const failures = (
      ['consoleText', 'consoleMuted', 'consoleGold', 'consoleDanger', 'consoleSuccess'] as const
    )
      .flatMap((text) =>
        surfaces.map((surface) => [text, surface, contrastRatio(colors[text], surface)] as const),
      )
      .filter(([, , ratio]) => ratio < AA)
      .map(([text, surface, ratio]) => `${text} auf ${surface}: ${ratio.toFixed(2)}`)
    expect(failures).toEqual([])
  })

  it.each([
    ['dark', rootBlock],
    ['light', lightBlock],
  ] as const)('%s: Fokusrahmen hebt sich von der Konsole ab (3:1)', (theme, block) => {
    const colors = themeColorsV2(theme)
    for (const surface of [...stops(block, '--ds-console-bg'), colors.consoleLcd]) {
      expect(contrastRatio(colors.consoleFocus, surface)).toBeGreaterThanOrEqual(3)
    }
  })

  it('light: Rahmen von Buttons und Feldern heben sich von jeder Fläche ab (3:1)', () => {
    const colors = themeColorsV2('light')
    const surfaces = [
      ...stops(lightBlock, '--ds-console-bg'),
      ...stops(lightBlock, '--ds-console-screen'),
      colors.consoleLcd,
      colors.surface1,
    ]
    for (const surface of surfaces) {
      expect(contrastRatio(colors.consoleControlBorder, surface)).toBeGreaterThanOrEqual(3)
    }
  })

  it('light: gesperrte Bedienelemente bleiben lesbar (4,5:1)', () => {
    const colors = themeColorsV2('light')
    expect(
      contrastRatio(colors.consoleDisabledText, colors.consoleDisabledBg),
    ).toBeGreaterThanOrEqual(AA)
    expect(contrastRatio(colors.consoleDisabledText, colors.surface1)).toBeGreaterThanOrEqual(AA)
  })
})

describe('Player der Konsole (WCAG 1.4.11, 3:1)', () => {
  it.each(['dark', 'light'] as const)('%s: Icon auf jeder Stufe des Goldknopfs', (theme) => {
    const colors = themeColorsV2(theme)
    const block = theme === 'dark' ? rootBlock : lightBlock
    const stops = block['--ds-console-knob']?.match(/#[0-9a-f]{6}/gi) ?? []
    expect(stops).toHaveLength(4)
    for (const stop of stops) {
      expect(contrastRatio(colors.consoleOnKnob, stop)).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(['dark', 'light'] as const)(
    '%s: blauer Fortschritt hebt sich von der Schiene ab',
    (theme) => {
      const colors = themeColorsV2(theme)
      expect(contrastRatio(colors.consoleRailFill, colors.consoleRail)).toBeGreaterThanOrEqual(3)
    },
  )
})

describe('tokens-v2.ts', () => {
  it('liefert Farbwerte, Variablennamen und var()-Ausdrücke', () => {
    expect(colorTokenV2('dark', 'accent')).toBe('#d4a257')
    expect(colorTokenV2('light', 'accent')).toBe('#8f6320')
    expect(colorTokenV2('dark', 'accentFill')).toBe('#8f6320')
    expect(colorTokenV2('light', 'onAccent')).toBe('#ffffff')
    expect(colorCssVarV2('text2')).toBe('--ds-text-2')
    expect(cssVarV2('text2')).toBe('var(--ds-text-2)')
    expect(cssVarV2('surface1', '#111d33')).toBe('var(--ds-surface-1, #111d33)')
  })

  it('liefert eine flache Farbkarte je Theme', () => {
    expect(Object.keys(themeColorsV2('dark'))).toEqual(Object.keys(tokens.color.dark))
    expect(themeColorsV2('light').surface0).toBe('#f6f5f1')
  })

  it('liefert Größen und Breakpoints als Zahlen', () => {
    expect(controlSizesV2).toEqual({ sm: 28, md: 36, lg: 40, row: 44 })
    expect(breakpointsV2).toEqual({ phone: 480, tablet: 768, desktop: 1024 })
  })
})

describe('Verlauf der Primär-Buttons', () => {
  it.each([
    ['dark', rootBlock],
    ['light (.light-theme)', lightBlock],
    ["light ([data-theme='light'])", dataThemeLightBlock],
  ] as const)('%s: jede Stufe hält mit weißer Schrift AA', (_name, block) => {
    for (const name of ['--ds-accent-fill-grad', '--ds-accent-fill-grad-hover']) {
      const stops = block[name]?.match(/#[0-9a-f]{6}/gi) ?? []
      expect(stops).toHaveLength(3)
      for (const stop of stops) {
        expect(contrastRatio('#ffffff', stop)).toBeGreaterThanOrEqual(AA)
      }
    }
  })
})

describe('Hellgoldene Buttons (WCAG 1.4.3 / 1.4.11)', () => {
  const GOLD = ['--ds-gold-btn-bg', '--ds-gold-btn-bg-hover', '--ds-gold-btn-bg-active']
  const goldStops = (block: Record<string, string>) =>
    GOLD.flatMap((name) => block[name]?.match(/#[0-9a-f]{6}/gi) ?? [])

  it.each([
    ['dark', rootBlock],
    ['light (.light-theme)', lightBlock],
    ["light ([data-theme='light'])", dataThemeLightBlock],
  ] as const)('%s: jede Goldstufe (Ruhe, Hover, gedrückt) hält ≥ 6,8:1', (_name, block) => {
    const stops = goldStops(block)
    expect(stops).toHaveLength(8)
    // Dark: dunkle Schrift auf Gold. Light: Umriss gegen Gold (WCAG 2.2, Note 5 zu
    // „contrast ratio“: ein schmaler Umriss zählt zum Buchstaben).
    const ink = block === rootBlock ? block['--ds-gold-btn-text'] : block['--ds-gold-btn-outline']
    expect(ink).toBe('#2a1a04')
    const failures = stops
      .map((stop) => [stop, contrastRatio(ink ?? '', stop)] as const)
      .filter(([, ratio]) => ratio < 6.8)
      .map(([stop, ratio]) => `${stop}: ${ratio.toFixed(2)}`)
    expect(failures).toEqual([])
  })

  it('light: weiße Schrift mit Umriss, Weiß gegen Umriss ≥ 16:1', () => {
    expect(lightBlock['--ds-gold-btn-text']).toBe('#ffffff')
    expect(lightBlock['--ds-gold-btn-text-outline']).toContain('#2a1a04')
    expect(lightBlock['--ds-gold-btn-icon-outline']).toContain('#2a1a04')
    expect(rootBlock['--ds-gold-btn-text-outline']).toBe('none')
    expect(contrastRatio('#ffffff', lightBlock['--ds-gold-btn-outline'] ?? '')).toBeGreaterThan(16)
  })

  it('light: Rahmen hebt die Goldfläche von jeder hellen Fläche ab (3:1, Seite ≥ 6,3:1)', () => {
    const colors = themeColorsV2('light')
    const surfaces = [
      colors.surface0,
      colors.surface1,
      colors.surface2,
      colors.surface3,
      ...(lightBlock['--ds-console-bg']?.match(/#[0-9a-f]{6}/gi) ?? []),
      ...(lightBlock['--ds-console-screen']?.match(/#[0-9a-f]{6}/gi) ?? []),
    ]
    for (const surface of surfaces) {
      expect(contrastRatio(colors.goldBtnBorder, surface)).toBeGreaterThanOrEqual(3)
    }
    expect(contrastRatio(colors.goldBtnBorder, colors.surface0)).toBeGreaterThanOrEqual(6.3)
  })

  it.each([
    ['dark', rootBlock],
    ['light', lightBlock],
  ] as const)('%s: Fokusrahmen hebt sich von Seite und Konsole ab (3:1)', (theme, block) => {
    const colors = themeColorsV2(theme)
    const surfaces = [
      colors.surface0,
      colors.surface1,
      colors.surface2,
      ...(block['--ds-console-bg']?.match(/#[0-9a-f]{6}/gi) ?? []),
    ]
    for (const surface of surfaces) {
      expect(contrastRatio(colors.goldBtnFocus, surface)).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(THEMES)('%s: gesperrt, Zähl-Pill und Auswahlrahmen', (theme) => {
    const colors = themeColorsV2(theme)
    const block = theme === 'dark' ? rootBlock : lightBlock
    expect(
      contrastRatio(colors.goldBtnDisabledText, colors.goldBtnDisabledBg),
    ).toBeGreaterThanOrEqual(AA)
    expect(contrastRatio(colors.goldBtnPillText, colors.goldBtnPillBg)).toBeGreaterThanOrEqual(AA)
    const ring = block['--ds-gold-btn-selected']?.match(/#[0-9a-f]{6}/i)?.[0] ?? ''
    for (const stop of goldStops(block)) {
      expect(contrastRatio(ring, stop)).toBeGreaterThanOrEqual(3)
    }
  })

  it('werden global geladen und decken jeden Button der Templates ab', () => {
    const main = readRelative(base, '../../src/main.ts')
    expect(main).toContain("import './assets/kodini-buttons-gold.css'")
    const goldCss = readRelative(base, '../../src/assets/kodini-buttons-gold.css')
    const firstList = goldCss.match(/#app\s*:is\(([^)]*)\)/)?.[1] ?? ''
    const covered = new Set([...firstList.matchAll(/\.([\w-]+)/g)].map((m) => m[1]))
    expect(covered.size).toBeGreaterThanOrEqual(12)
    const files = import.meta.glob('../../src/**/*.vue', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
    // Ausnahmen: Einträge in Listen und Akkordeons, keine Buttons im Sinne der Gestaltung
    const exempt = /history-row|faq-question|toast/
    const missing = Object.entries(files).flatMap(([file, source]) =>
      [...source.matchAll(/<button\b[^>]*?\sclass="([^"]+)"/g)]
        .map((m) => m[1] ?? '')
        .filter((cls) => !exempt.test(cls))
        .filter((cls) => !cls.split(/\s+/).some((c) => covered.has(c)))
        .map((cls) => `${file}: ${cls}`),
    )
    expect(missing).toEqual([])
    for (const cls of ['btn-hero', 'blog-open', 'back-link']) expect(covered.has(cls)).toBe(true)
  })
})
