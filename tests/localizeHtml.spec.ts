// @vitest-environment node
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { escapeHtml, localizeHtml } from '../src/utils/localizeHtml'
import { DE_PAGES, EN_PAGES, ROUTE_SEO, SITE_ORIGIN } from '../src/config/routeSeo'

// Prüft die englische Sprachfassung, die der Build als dist/index.en.html schreibt
// (nginx liefert sie für ?lang=en aus), gegen die echte index.html.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const DE = { title: ROUTE_SEO.landing.title.de, description: ROUTE_SEO.landing.description.de }
const EN = { title: ROUTE_SEO.landing.title.en, description: ROUTE_SEO.landing.description.en }
const DE_URL = `${SITE_ORIGIN}${ROUTE_SEO.landing.canonicalPath}`
const EN_URL = `${DE_URL}?lang=en`

const unescape = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
const pick = (source: string, pattern: RegExp) => unescape(source.match(pattern)?.[1] ?? '')
const headOf = (source: string) => source.slice(0, source.search(/<\/head>/i))
const title = (source: string) => pick(headOf(source), /<title[^>]*>([\s\S]*?)<\/title>/i)
const lang = (source: string) => pick(source, /<html\b[^>]*\slang="([^"]*)"/i)
const meta = (source: string, name: string) =>
  pick(
    headOf(source).match(
      new RegExp(`<meta\\b[^>]*\\s(?:name|property)="${name}"[^>]*>`, 'i'),
    )?.[0] ?? '',
    /\scontent="([^"]*)"/i,
  )
const canonical = (source: string) =>
  pick(headOf(source).match(/<link\b[^>]*\srel="canonical"[^>]*>/i)?.[0] ?? '', /\shref="([^"]*)"/i)
const hreflangs = (source: string) =>
  headOf(source).match(/<link\b[^>]*\shreflang="[^"]*"[^>]*>/gi) ?? []

const en = localizeHtml(html, { lang: 'en', ...EN, canonical: EN_URL })

test('englische Fassung: lang, Titel, Description und Canonical', () => {
  assert.equal(lang(en), 'en')
  assert.equal(title(en), EN.title)
  assert.equal(meta(en, 'description'), EN.description)
  assert.equal(canonical(en), EN_URL)
})

test('englische Fassung: Open Graph und Twitter folgen, soweit vorhanden', () => {
  for (const name of ['og:title', 'twitter:title']) {
    if (meta(html, name)) assert.equal(meta(en, name), EN.title)
  }
  for (const name of ['og:description', 'twitter:description']) {
    if (meta(html, name)) assert.equal(meta(en, name), EN.description)
  }
  for (const name of ['og:url', 'twitter:url']) {
    if (meta(html, name)) assert.equal(meta(en, name), EN_URL)
  }
  if (meta(html, 'og:locale')) assert.equal(meta(en, 'og:locale'), 'en_US')
})

test('hreflang, Body und SSI-Includes bleiben unverändert', () => {
  assert.equal(hreflangs(html).length, 3)
  assert.deepEqual(hreflangs(en), hreflangs(html))
  assert.equal(en.slice(en.search(/<\/head>/i)), html.slice(html.search(/<\/head>/i)))
  const includes = (source: string) => source.match(/<!--\s*#include [^>]*-->/g) ?? []
  assert.deepEqual(includes(en), includes(html))
})

test('deutscher Head der Quelldatei stimmt mit den Metadaten überein', () => {
  assert.equal(lang(html), 'de')
  assert.equal(title(html), DE.title)
  assert.equal(meta(html, 'description'), DE.description)
  assert.equal(canonical(html), DE_URL)
})

test('englische Metadaten halten die SEO-Längen ein', () => {
  assert.ok(EN.title.length <= 70, `Titel ${EN.title.length} Zeichen`)
  assert.ok(EN.description.length >= 100 && EN.description.length <= 165)
})

test('maskiert Sonderzeichen und bricht bei fehlenden oder doppelten Pflicht-Tags ab', () => {
  const minimal = (extra = '') =>
    `<!doctype html><html lang="de"><head><title>T</title>` +
    `<meta name="description" content="D"><link rel="canonical" href="${DE_URL}">${extra}` +
    `</head><body><svg><title>Icon</title></svg></body></html>`
  const head = { lang: 'en', title: 'A & "B" <C>', description: 'x > y & z', canonical: EN_URL }
  const out = localizeHtml(minimal(), head)
  assert.ok(out.includes('<title>A &amp; &quot;B&quot; &lt;C&gt;</title>'))
  assert.ok(out.includes('content="x &gt; y &amp; z"'))
  assert.ok(out.includes('<svg><title>Icon</title></svg>'))
  assert.equal(escapeHtml('$&'), '$&amp;')
  assert.throws(() => localizeHtml(minimal().replace(/<link[^>]*>/, ''), head), /canonical/)
  assert.throws(
    () => localizeHtml(minimal('<meta name="description" content="E">'), head),
    /description/,
  )
  assert.throws(() => localizeHtml('<html lang="de"><title>x</title>', head), /head/)
})

test('jede englische Seite des Builds hat eigenen Titel, Description und Canonical', () => {
  assert.deepEqual(
    EN_PAGES.map((page) => page.file),
    ['index.en.html', 'app.en.html', 'anleitung.en.html'],
  )
  const titles = new Set<string>()
  for (const { file, route } of EN_PAGES) {
    const seo = ROUTE_SEO[route]
    assert.ok(seo, `ROUTE_SEO.${route} fehlt (${file})`)
    const deUrl = `${SITE_ORIGIN}${seo.canonicalPath}`
    const url = `${deUrl}?lang=en`
    const page = localizeHtml(html, {
      lang: 'en',
      title: seo.title.en,
      description: seo.description.en,
      canonical: url,
      alternates: { de: deUrl, en: url, 'x-default': deUrl },
    })
    assert.deepEqual(
      hreflangs(page).map((link) => pick(link, /\shref="([^"]*)"/i)),
      [deUrl, url, deUrl],
      file,
    )
    assert.equal(lang(page), 'en', file)
    assert.equal(title(page), seo.title.en, file)
    assert.equal(meta(page, 'description'), seo.description.en, file)
    assert.equal(canonical(page), url, file)
    titles.add(seo.title.en)
  }
  assert.equal(titles.size, EN_PAGES.length)
})

test('deutsche Unterseiten haben eigenen Titel und Canonical auf sich selbst', () => {
  assert.deepEqual(
    DE_PAGES.map((page) => page.file),
    ['anleitung.html'],
  )
  for (const { file, route } of DE_PAGES) {
    const seo = ROUTE_SEO[route]
    assert.ok(seo, `ROUTE_SEO.${route} fehlt (${file})`)
    const url = `${SITE_ORIGIN}${seo.canonicalPath}`
    const page = localizeHtml(html, {
      lang: 'de',
      title: seo.title.de,
      description: seo.description.de,
      canonical: url,
      alternates: { de: url, en: `${url}?lang=en`, 'x-default': url },
    })
    assert.equal(lang(page), 'de', file)
    assert.equal(title(page), seo.title.de, file)
    assert.notEqual(seo.title.de, ROUTE_SEO.landing.title.de, file)
    assert.equal(meta(page, 'description'), seo.description.de, file)
    assert.equal(canonical(page), url, file)
    assert.equal(meta(page, 'og:url'), url, file)
  }
})

test('alternates: unbekannter hreflang-Wert bricht ab', () => {
  assert.throws(
    () => localizeHtml(html, { lang: 'en', ...EN, canonical: EN_URL, alternates: { fr: EN_URL } }),
    /hreflang="fr"/,
  )
})

const h1Of = (source: string) => pick(source, /<div id="app"><h1>([^<]*)<\/h1><\/div>/)

test('H1 steht je Sprache und Seite schon im HTML, Vue ersetzt sie beim Start', () => {
  // Quelldatei = deutsche Startseite
  assert.equal(h1Of(html), ROUTE_SEO.landing.h1.de)
  for (const [files, language] of [
    [EN_PAGES, 'en'],
    [DE_PAGES, 'de'],
  ] as const) {
    for (const { file, route } of files) {
      const seo = ROUTE_SEO[route]
      const page = localizeHtml(html, {
        lang: language,
        title: seo.title[language],
        description: seo.description[language],
        canonical: `${SITE_ORIGIN}${seo.canonicalPath}`,
        h1: seo.h1[language],
      })
      assert.equal(h1Of(page), seo.h1[language], file)
      assert.equal((page.match(/<h1/g) ?? []).length, 1, file)
    }
  }
})

test('Container mit fremdem Inhalt oder ohne #app bricht ab', () => {
  const page = (body: string) =>
    `<html lang="de"><head><title>T</title><meta name="description" content="D">` +
    `<link rel="canonical" href="${DE_URL}"></head><body>${body}</body></html>`
  const head = { lang: 'en', title: 'T', description: 'D', canonical: EN_URL, h1: 'H' }
  assert.ok(
    localizeHtml(page('<div id="app"></div>'), head).includes('<div id="app"><h1>H</h1></div>'),
  )
  assert.throws(() => localizeHtml(page('<div id="app"><p>x</p></div>'), head), /id="app"/)
  assert.throws(() => localizeHtml(page(''), head), /id="app"/)
})

test('alle Titel halten höchstens 65 Zeichen (wie im HTML, & als &amp;)', () => {
  for (const [route, seo] of Object.entries(ROUTE_SEO)) {
    for (const language of ['de', 'en'] as const) {
      const length = escapeHtml(seo.title[language]).length
      assert.ok(length <= 65, `${route}/${language}: ${length} Zeichen`)
    }
  }
})
