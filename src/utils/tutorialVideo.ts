/**
 * Video-Tutorial der Startseite. Die Dateien liegen auf dem Webserver unter
 * /videos/ (gleicher Ursprung wie das Tool), daher root-relative Pfade.
 */
export const TUTORIAL_VIDEO_URL = '/videos/audio-normalizer.mp4'
export const TUTORIAL_SUBTITLES_EN_URL = '/videos/audio-normalizer.en.vtt'

/** Sprache der vorhandenen Untertitel-Spur (das Video selbst ist deutsch). */
const SUBTITLE_LANG = 'en'

interface SubtitleTrack {
  language: string
  mode: TextTrackMode
}

/**
 * Blendet die englischen Untertitel ein, wenn die Oberfläche englisch ist,
 * und sonst aus. Der Nutzer kann sie im Player jederzeit selbst umschalten.
 */
export function applyTutorialSubtitles(tracks: ArrayLike<SubtitleTrack>, locale: string): void {
  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i]
    if (!track || track.language !== SUBTITLE_LANG) continue
    track.mode = locale === SUBTITLE_LANG ? 'showing' : 'disabled'
  }
}
