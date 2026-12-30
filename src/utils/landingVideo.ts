/**
 * Hero-Video der Startseite. Die Datei liegt auf dem Webserver unter /videos/
 * (gleicher Ursprung wie das Tool). Sie ist sprachneutral und gilt für DE und EN.
 */
export const LANDING_VIDEO_URL = '/videos/audio-normalisierer-landingpage.mp4'

/** Intrinsische Videomaße (px): reservieren den Platz, kein Layout-Shift beim Laden. */
export const LANDING_VIDEO_WIDTH = 1920
export const LANDING_VIDEO_HEIGHT = 1080

/** Erstes Einzelbild des Videos in `public/`, sichtbar bis zum Start der Wiedergabe. */
export const LANDING_POSTER_FILE = 'normalizer-landingpage-poster.webp'

export function landingPosterSrc(baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${base}${LANDING_POSTER_FILE}`
}

/** Von selbst starten nur, wenn im System nicht „Bewegung reduzieren“ eingestellt ist. */
export function shouldAutoplayLandingVideo(matchMedia: (query: string) => { matches: boolean }) {
  return !matchMedia('(prefers-reduced-motion: reduce)').matches
}
