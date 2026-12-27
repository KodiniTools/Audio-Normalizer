import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// Unit tests run in plain Node; the few browser globals the store touches
// (AudioBuffer, AudioContext, URL.createObjectURL, localStorage) are stubbed
// in tests/setup.ts. Component specs opt into jsdom per file via @vitest-environment.
export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'node',
    include: ['tests/**/*.spec.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
