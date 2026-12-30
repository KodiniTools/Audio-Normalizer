<template>
  <div class="landing-page">
    <HeroNav />

    <!-- Hero Section -->
    <section class="hero">
      <div class="container">
        <div class="hero-content">
          <h1 class="hero-title">
            <span class="hero-title-first">{{ heroTitleParts.first }}</span>
            <template v-if="heroTitleParts.rest">
              {{ ' ' }}<span class="hero-title-rest">{{ heroTitleParts.rest }}</span>
            </template>
          </h1>
          <p class="hero-subtitle">{{ t('hero-subtitle') }}</p>
          <p class="hero-description">{{ t('hero-description') }}</p>
          <router-link to="/app" class="btn-hero"> {{ t('hero-cta') }} </router-link>
        </div>
        <figure class="hero-media">
          <!-- Startet stumm (sonst blockiert der Browser), Ton und Pause über die Bedienleiste -->
          <video
            ref="heroVideo"
            class="hero-video"
            :src="LANDING_VIDEO_URL"
            :poster="heroPosterSrc"
            :width="LANDING_VIDEO_WIDTH"
            :height="LANDING_VIDEO_HEIGHT"
            :aria-label="t('hero-video-label')"
            :autoplay="heroAutoplay"
            :preload="heroAutoplay ? 'auto' : 'none'"
            muted
            loop
            playsinline
            controls
          ></video>
        </figure>
      </div>
    </section>

    <!-- Funktionen im Überblick -->
    <section id="features" class="features">
      <div class="container">
        <h2 class="section-title">{{ t('features-title') }}</h2>
        <div class="features-grid">
          <div v-for="feature in features" :key="feature.titleKey" class="feature-card">
            <h3>{{ t(feature.titleKey) }}</h3>
            <p>{{ t(feature.descKey) }}</p>
          </div>
        </div>

        <!-- Video-Tutorial: öffnet in einem eigenen, schliessbaren Fenster -->
        <div class="tutorial">
          <button
            type="button"
            class="btn-hero tutorial-toggle"
            aria-haspopup="dialog"
            @click="openTutorial"
          >
            {{ t('tutorial-button') }}
          </button>
        </div>
        <TutorialDialog ref="tutorialDialog" />
      </div>
    </section>

    <!-- Ablauf in drei Schritten -->
    <section id="steps" class="benefits steps">
      <div class="container">
        <h2 class="section-title">{{ t('steps-title') }}</h2>
        <ol class="benefits-grid steps-list">
          <li v-for="(step, index) in steps" :key="step.titleKey" class="benefit-card step-card">
            <span class="step-number" aria-hidden="true">{{ index + 1 }}</span>
            <h3>{{ t(step.titleKey) }}</h3>
            <p>{{ t(step.descKey) }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- FAQ Section -->
    <section id="faq" class="faq">
      <div class="container">
        <h2 class="section-title">{{ t('faq-title') }}</h2>
        <div class="faq-list">
          <div
            v-for="(faq, index) in faqs"
            :key="faq.questionKey"
            class="faq-item"
            :class="{ 'faq-open': faq.isOpen }"
          >
            <h3 class="faq-heading">
              <button
                :id="`faq-q-${index}`"
                class="faq-question"
                :aria-expanded="faq.isOpen"
                :aria-controls="`faq-a-${index}`"
                @click="toggleFaq(faq)"
              >
                <span>{{ t(faq.questionKey) }}</span>
                <span class="faq-icon" aria-hidden="true">{{ faq.isOpen ? '−' : '+' }}</span>
              </button>
            </h3>
            <div
              v-show="faq.isOpen"
              :id="`faq-a-${index}`"
              class="faq-answer"
              role="region"
              :aria-labelledby="`faq-q-${index}`"
            >
              <p>{{ t(faq.answerKey) }}</p>
              <ul v-if="faq.listKeys">
                <li v-for="key in faq.listKeys" :key="key">{{ t(key) }}</li>
              </ul>
              <p v-if="faq.closingKey">{{ t(faq.closingKey) }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Verwandte Tools -->
    <section class="related">
      <div class="container">
        <h2 class="section-title">{{ t('related-title') }}</h2>
        <ul class="related-grid">
          <li v-for="tool in RELATED_TOOLS" :key="tool.url">
            <a :href="tool.url" class="related-card">
              <span class="related-name">{{ t(tool.titleKey) }}</span>
              <span class="related-desc">{{ t(tool.descKey) }}</span>
            </a>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useI18n } from '../composables/useI18n'
  import HeroNav from '../components/HeroNav.vue'
  import TutorialDialog from '../components/TutorialDialog.vue'
  import { splitHeroTitle } from '../utils/heroTitle'
  import {
    LANDING_VIDEO_HEIGHT,
    LANDING_VIDEO_URL,
    LANDING_VIDEO_WIDTH,
    landingPosterSrc,
    shouldAutoplayLandingVideo,
  } from '../utils/landingVideo'
  import { LANDING_FAQS, RELATED_TOOLS } from '../data/landingContent'

  const { t } = useI18n()

  const tutorialDialog = ref<InstanceType<typeof TutorialDialog> | null>(null)
  const heroVideo = ref<HTMLVideoElement | null>(null)

  /** Öffnet das Tutorial; das Hero-Video wird stumm, damit nie zwei Tonspuren laufen. */
  const openTutorial = (): void => {
    if (heroVideo.value) heroVideo.value.muted = true
    void tutorialDialog.value?.open()
  }

  /** Erstes Wort in Gold, Rest in Logo-Blau (siehe kodini-layout-stage1.css). */
  const heroTitleParts = computed(() => splitHeroTitle(t('hero-title')))
  const heroPosterSrc = landingPosterSrc(import.meta.env.BASE_URL)
  const heroAutoplay = shouldAutoplayLandingVideo((query) => window.matchMedia(query))

  const features = [
    { titleKey: 'feature1-title', descKey: 'feature1-desc' },
    { titleKey: 'feature2-title', descKey: 'feature2-desc' },
    { titleKey: 'feature3-title', descKey: 'feature3-desc' },
    { titleKey: 'feature4-title', descKey: 'feature4-desc' },
    { titleKey: 'feature5-title', descKey: 'feature5-desc' },
    { titleKey: 'feature6-title', descKey: 'feature6-desc' },
  ]

  const steps = [
    { titleKey: 'step1-title', descKey: 'step1-desc' },
    { titleKey: 'step2-title', descKey: 'step2-desc' },
    { titleKey: 'step3-title', descKey: 'step3-desc' },
  ]

  const faqs = ref(LANDING_FAQS.map((faq) => ({ ...faq, isOpen: false })))

  const toggleFaq = (faq: { isOpen: boolean }) => {
    faq.isOpen = !faq.isOpen
  }
</script>

<style scoped>
  /* Layout */
  .landing-page {
    min-height: 100vh;
    background: var(--ds-surface-0);
    color: var(--ds-text);
    position: relative;
    z-index: 1;
    font-size: var(--ds-text-md);
    line-height: var(--ds-leading);
  }

  .container {
    max-width: var(--ds-container);
    margin: 0 auto;
    padding: 0 var(--ds-gutter);
  }

  /* Hero Section */
  .hero {
    padding: var(--ds-space-16) 0 var(--ds-space-12);
    text-align: center;
  }

  .hero-content {
    max-width: 680px;
    margin: 0 auto;
  }

  .hero-title {
    font-size: var(--ds-text-3xl);
    font-weight: var(--ds-weight-bold);
    line-height: var(--ds-leading-tight);
    letter-spacing: var(--ds-tracking-tight);
    color: var(--ds-text);
    margin-bottom: var(--ds-space-3);
  }

  .hero-subtitle {
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-medium);
    color: var(--ds-text);
    margin-bottom: var(--ds-space-3);
  }

  .hero-description {
    font-size: var(--ds-text-md);
    color: var(--ds-text-2);
    margin-bottom: var(--ds-space-6);
  }

  .btn-hero {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--ds-control-lg);
    padding: 0 var(--ds-space-5);
    border-radius: var(--ds-radius-md);
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-semibold);
    text-decoration: none;
    transition: background-color var(--ds-duration) var(--ds-ease);
  }

  /* Hero-Video: höchstens 800 px breit, skaliert mobil auf Containerbreite.
     width/height-Attribute + aspect-ratio reservieren den Platz (kein Layout-Shift). */
  .hero-media {
    max-width: 800px;
    margin: var(--ds-space-10) auto 0;
    border: var(--ds-border-width) solid var(--ds-border);
    border-radius: var(--ds-radius-lg);
    overflow: hidden;
    background: var(--ds-surface-2);
  }

  .hero-video {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
  }

  /* Sections alternate between page and panel surface. */
  .features,
  .faq {
    padding: var(--ds-space-12) 0;
    background: var(--ds-surface-1);
    border-top: var(--ds-border-width) solid var(--ds-border);
    border-bottom: var(--ds-border-width) solid var(--ds-border);
  }

  .benefits {
    padding: var(--ds-space-12) 0;
  }

  /* Anker-Ziele müssen unter beiden Sticky-Leisten liegen:
     globale Navigation (70 px) + HeroNav */
  .features,
  .faq {
    scroll-margin-top: calc(70px + var(--ds-topbar-height));
  }

  .section-title {
    text-align: center;
    font-size: var(--ds-text-2xl);
    font-weight: var(--ds-weight-bold);
    line-height: var(--ds-leading-tight);
    letter-spacing: var(--ds-tracking-tight);
    margin-bottom: var(--ds-space-8);
  }

  /* Cards: on a panel section they sit on the page surface, and vice versa. */
  .features-grid,
  .benefits-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: var(--ds-gap);
  }

  .feature-card,
  .benefit-card {
    border: var(--ds-border-width) solid var(--ds-border);
    border-radius: var(--ds-radius-lg);
    padding: var(--ds-space-5);
    transition: border-color var(--ds-duration) var(--ds-ease);
  }

  .feature-card {
    background: var(--ds-surface-0);
  }

  .benefit-card {
    background: var(--ds-surface-1);
  }

  .feature-card:hover,
  .benefit-card:hover {
    border-color: var(--ds-border-strong);
  }

  /* Drei Schritte: nummerierte Karten, darunter der Link zur Anleitung */
  .steps-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .step-number {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ds-control-md);
    height: var(--ds-control-md);
    border: var(--ds-border-width) solid var(--ds-border-strong);
    border-radius: 50%;
    background: var(--ds-surface-2);
    color: var(--ds-text);
    font-size: var(--ds-text-lg);
    margin-bottom: var(--ds-space-3);
  }

  .tutorial {
    display: flex;
    justify-content: center;
    margin-top: var(--ds-space-8);
  }

  .tutorial-toggle {
    cursor: pointer;
  }

  .related-card:focus-visible {
    outline: none;
    box-shadow: var(--ds-focus-ring);
  }

  .feature-card h3,
  .benefit-card h3 {
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-semibold);
    line-height: var(--ds-leading-tight);
    margin-bottom: var(--ds-space-2);
    color: var(--ds-text);
  }

  .feature-card p,
  .benefit-card p {
    color: var(--ds-text-2);
    font-size: var(--ds-text-md);
    margin: 0;
  }

  /* FAQ Section */
  .faq-list {
    max-width: 720px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
  }

  .faq-item {
    background: var(--ds-surface-0);
    border: var(--ds-border-width) solid var(--ds-border);
    border-radius: var(--ds-radius-md);
    overflow: hidden;
    transition: border-color var(--ds-duration) var(--ds-ease);
  }

  .faq-item:hover,
  .faq-open {
    border-color: var(--ds-border-strong);
  }

  .faq-heading {
    margin: 0;
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-regular);
  }

  .faq-question {
    width: 100%;
    min-height: var(--ds-row-height);
    padding: var(--ds-space-3) var(--ds-space-5);
    background: none;
    border: none;
    color: var(--ds-text);
    font: inherit;
    font-size: var(--ds-text-lg);
    font-weight: var(--ds-weight-medium);
    text-align: left;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--ds-space-4);
    transition: background-color var(--ds-duration) var(--ds-ease);
  }

  .faq-question:hover {
    background: var(--ds-surface-2);
  }

  .faq-question:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--ds-accent);
  }

  .faq-icon {
    font-size: var(--ds-text-xl);
    color: var(--ds-text-2);
    flex-shrink: 0;
  }

  .faq-answer {
    padding: 0 var(--ds-space-5) var(--ds-space-4);
    color: var(--ds-text-2);
    font-size: var(--ds-text-md);
  }

  .faq-answer p {
    margin: 0;
  }

  .faq-answer ul {
    margin: var(--ds-space-2) 0;
    padding-left: var(--ds-space-5);
  }

  .faq-answer li {
    margin-bottom: var(--ds-space-1);
  }

  /* Verwandte Tools am Seitenende */
  .related {
    padding: var(--ds-space-12) 0;
  }

  .related-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: var(--ds-gap);
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .related-card {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    height: 100%;
    padding: var(--ds-space-4) var(--ds-space-5);
    border: var(--ds-border-width) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-lg);
    background: var(--ds-surface-1);
    text-decoration: none;
    transition: border-color var(--ds-duration) var(--ds-ease);
  }

  .related-card:hover {
    border-color: var(--ds-link);
  }

  .related-name {
    color: var(--ds-link);
    font-size: var(--ds-text-lg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .related-desc {
    color: var(--ds-text-2);
    font-size: var(--ds-text-md);
  }

  /* Responsive - Tablet */
  @media (max-width: 768px) {
    .container {
      padding: 0 var(--ds-space-4);
    }

    .features,
    .faq {
      scroll-margin-top: calc(60px + var(--ds-topbar-height));
    }

    .hero {
      padding: var(--ds-space-10) 0 var(--ds-space-8);
    }

    .hero-title {
      font-size: var(--ds-text-2xl);
    }

    .hero-media {
      margin-top: var(--ds-space-8);
    }

    .section-title {
      font-size: var(--ds-text-xl);
      margin-bottom: var(--ds-space-6);
    }

    .features-grid,
    .benefits-grid {
      grid-template-columns: 1fr;
    }

    .features,
    .benefits,
    .faq,
    .related {
      padding: var(--ds-space-8) 0;
    }

    .related-grid {
      grid-template-columns: 1fr;
    }

    .faq-question {
      padding: var(--ds-space-3) var(--ds-space-4);
      font-size: var(--ds-text-md);
    }

    .faq-answer {
      padding: 0 var(--ds-space-4) var(--ds-space-3);
    }
  }

  /* Responsive - Phone */
  @media (max-width: 480px) {
    .container {
      padding: 0 var(--ds-space-3);
    }

    .hero {
      padding: var(--ds-space-8) 0 var(--ds-space-6);
    }

    .hero-subtitle {
      font-size: var(--ds-text-md);
    }

    .hero-media {
      margin-top: var(--ds-space-6);
      border-radius: var(--ds-radius-md);
    }

    .btn-hero {
      width: 100%;
      max-width: 320px;
      height: var(--ds-row-height);
    }

    .feature-card,
    .benefit-card {
      padding: var(--ds-space-4);
    }
  }
</style>
