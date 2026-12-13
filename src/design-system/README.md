# Design-System · Tokens v2

Design Tokens des Audio Normalizers. Sie sind eine Kopie der v2-Tokens des Collage Makers
(`KodiniTools/Collage-Maker`, `src/design-system/`, Stand `9dc4eca`), der sie vom Playlist
Generator übernimmt. So teilen die Apps auf kodinitools.com dieselbe Palette, dieselben Radien,
dieselbe Motion und dieselbe Schrift (Supreme). Werte werden dort gepflegt und hierher übernommen.

## Dateien

| Datei                                   | Zweck                                                                                                                            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `tokens-v2.css`                         | **Laufzeit-Quelle.** CSS Custom Properties `--ds-*`, Dark auf `:root`, Light auf `.light-theme` und `:root[data-theme='light']`. |
| `tokens-v2.json`                        | Maschinenlesbare Fassung (W3C-Design-Tokens-nah), `$extensions.css` nennt die Variable.                                          |
| `tokens-v2.ts`                          | Typisierter Zugriff für TS, z. B. `themeColorsV2('light')`.                                                                      |
| `tests/design-system/tokens-v2.spec.ts` | Konsistenz JSON ↔ CSS, Light-Spiegelung, Namespace, Kontrast-Audit (WCAG AA), Einbindung.                                        |
| `tests/design-system/tokenTestUtils.ts` | CSS-Block-Parser, Token-Walker, Kontrastberechnung.                                                                              |
| `tests/designTokens.spec.ts`            | Regressionsschutz für alle Stylesheets und `<style>`-Blöcke (siehe Regeln).                                                      |
| `tests/useTheme.spec.ts`                | Theme-Mechanik und Pre-Paint-Skript.                                                                                             |

Eingebunden werden die Tokens über `src/assets/styles.css` (`@import` als erste Regel), das
`main.ts` lädt. Dort stehen auch die `@font-face`-Regeln für Supreme Regular (400) aus
`src/assets/fonts/`, die Basis-Styles und die Angleichung der SSI-Partials (Nav, Footer,
Cookie-Banner). App-spezifische Styles: `src/assets/audio-app.css`.

## Theme-Mechanik

`src/composables/useTheme.ts` setzt `html[data-theme]` (für Tokens und SSI-Partials),
`body.light-theme` (Parität zu den anderen Apps) und `html.dark` (Altbestand für externe Skripte)
und synchronisiert das Theme-Icon der SSI-Navigation. Umschaltungen der Navigation kommen als
`theme-changed`-Event oder als direkte Änderung von `html[data-theme]` (MutationObserver) an.
Ein Inline-Skript in `index.html` setzt `data-theme` vor dem ersten Paint aus
`localStorage.theme`, damit es keinen Dark-Flash gibt. Standard ist Light.

## Regeln

| Rolle                        | Variable                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seite, Panel, Eingabe, Hover | `--ds-surface-0` … `--ds-surface-3`                                                                                                                                                                                                                                                                                                                |
| Rahmen, Feldrahmen           | `--ds-border`, `--ds-border-strong`                                                                                                                                                                                                                                                                                                                |
| Text 1–3                     | `--ds-text`, `--ds-text-2`, `--ds-text-3`                                                                                                                                                                                                                                                                                                          |
| Buttons (alle)               | Hellgold aus `src/assets/kodini-buttons-gold.css`: Fläche `--ds-gold-btn-bg` (Hover `-hover`, gedrückt/ausgewählt `-active` + `--ds-gold-btn-selected`), Schrift `--ds-gold-btn-text` (Dark #2a1a04, Light weiß mit `--ds-gold-btn-text-outline`), Rahmen `--ds-gold-btn-border`, Fokus `--ds-gold-btn-focus`, gesperrt `--ds-gold-btn-disabled-*` |
| Gold ohne Text               | `--ds-accent`, `--ds-accent-hover` (Rahmen, Fokus, Icons, Regler, Wellenform)                                                                                                                                                                                                                                                                      |
| Auswahl, aktive Fläche       | `--ds-accent-soft` + Rahmen `--ds-accent`                                                                                                                                                                                                                                                                                                          |
| Link, Status                 | `--ds-link`, `--ds-success`, `--ds-warning`, `--ds-danger`, `--ds-info`                                                                                                                                                                                                                                                                            |
| Layout-Verläufe, Hero-Akzent | `--ds-glow-blue`, `--ds-glow-cyan`, `--ds-heading-accent` (Unterzeile), Titel: `--ds-hero-title` (erstes Wort, Gold), `--ds-hero-title-blue` (Rest, Logo-Blau) (nur Audio Normalizer)                                                                                                                                                              |
| Radien                       | `--ds-radius-sm` (6) · `md` (10) · `lg` (16) · `full`                                                                                                                                                                                                                                                                                              |
| Schatten                     | `--ds-shadow-overlay` (nur Player, Toast, Popover, Dialog) · `--ds-focus-ring`                                                                                                                                                                                                                                                                     |
| Motion                       | `--ds-duration` (150 ms) · `--ds-duration-slow` (250 ms) · `--ds-ease`                                                                                                                                                                                                                                                                             |
| Schriftgrade                 | `--ds-text-xs` 12 · `sm` 13 · `md` 14 · `lg` 16 · `xl` 20 · `2xl` 24 · `3xl` 32                                                                                                                                                                                                                                                                    |
| Schrift, Gewichte            | `--ds-font-sans`, nur Supreme Regular: alle `--ds-weight-*` stehen auf 400                                                                                                                                                                                                                                                                         |
| Controls                     | `--ds-control-sm` 28 · `md` 36 · `lg` 40 · `--ds-row-height` 44 (Touch)                                                                                                                                                                                                                                                                            |

Gold ist Vollfläche nur für die Primäraktion, Fokus und aktive Zustände. Ein Rahmen (1 px), drei
Radien, Schatten nur für Overlays. Hover ändert Farbe, nie Größe. Destruktive Aktionen sind
textbasiert (`--ds-danger`) auf einer flachen Fläche. Hinweise liegen auf `--ds-surface-2`, die
Statusfarbe steht nur im Icon. `tests/designTokens.spec.ts` verhindert die Rückkehr der alten
Palette, fester Farbwerte, Gradients, Blur, Karten-Schatten und Hover-Transforms. Ausnahme ist
das Grundlayout aus Etappe 1 (`src/assets/kodini-layout-stage1.css`): Es darf die dort
festgelegten Blau-Cyan- und Flächenverläufe sowie die flexible Hero-Schriftgröße nutzen. Zweite Ausnahme:
Primär-Buttons tragen `--ds-accent-fill-grad` (Hover `--ds-accent-fill-grad-hover`), den dreistufigen
dunkelgoldenen Verlauf der KodiniTools-Startseite; der Verlauf steht nur in der Token-Datei.
Dritte Ausnahme: die Konsole der App-Ansicht (`src/assets/kodini-console-stage5.css`, Look des
MP3 Konverters). Sie ist im Dark-Modus dunkel und im Light-Modus hell (Papier-Töne) und nutzt nur die `--ds-console-*`-Tokens
(Flächen-, Button- und Display-Verläufe, `--ds-console-shadow`, `--ds-console-inset`) sowie
`--ds-radius-xl` (24 px). Jede Regel der Datei ist auf `.audio-app.console-look` begrenzt;
`tests/design-system/tokens-v2.spec.ts` prüft Konsolentext, Gold und Fokus gegen jede Verlaufsstufe (AA).
Gesperrte Bedienelemente sind im Dark-Modus halb transparent; im Light-Modus tragen sie stattdessen
`--ds-console-disabled-bg` mit `--ds-console-disabled-text` (≥ 4,5:1). `--ds-console-scheme` setzt
`color-scheme` der Konsole (dark/light) für native Felder.

**Hellgoldene Buttons** (`src/assets/kodini-buttons-gold.css`, global über `main.ts`): einzige Quelle
für Farbe, Zustände und Fokus aller Buttons und Links im Button-Look (`.btn`, `.chip`, `.preset-btn`,
`.pb-btn`, `.pb-icon-btn`, `.play-btn`, `.remove-btn`, `.item-btn`, `.hdr-btn`, `.btn-hero`,
`.blog-open`, `.back-link`). Komponenten und Etappen-Dateien setzen nur Maße. Dark: Schrift #2a1a04
(6,8–12,6:1 auf jeder Goldstufe). Light: weiße Schrift mit 1-px-Umriss #2a1a04 außen (`text-shadow`,
Icons per `drop-shadow`); nach WCAG 2.2 (Definition „contrast ratio“, Note 5) zählt der Umriss zum
Buchstaben: Umriss gegen Gold 6,8–13,7:1, Weiß gegen Umriss 16,8:1. Rahmen #7a5218 (Seite 6,3:1,
jede helle Fläche ≥ 5,4:1). Fokus als 2-px-`outline` mit 2 px Abstand. Ausgewählte Umschalter tragen
`aria-pressed` und einen 2-px-Innenrahmen. Gesperrt: ruhige Fläche ohne Gold, Schrift ≥ 4,5:1.
`tests/design-system/tokens-v2.spec.ts` prüft alle Stufen und dass jeder `<button>` abgedeckt ist.
