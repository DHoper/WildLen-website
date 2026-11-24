import tailwindcss from '@tailwindcss/vite'

const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:5173'

export default defineNuxtConfig({
  compatibilityDate: '2026-07-01',
  devtools: { enabled: false },
  modules: ['@nuxtjs/i18n', '@pinia/nuxt', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],

  // Components are imported explicitly for clarity; keep auto-import for composables/utils only.
  components: { dirs: [] },

  runtimeConfig: {
    // Server-side base URL for the API (e.g. internal network address in production).
    apiBaseServer: '',
    public: {
      apiBase: 'http://localhost:3000/api',
      siteUrl,
      mapStyle: 'https://tiles.openfreemap.org/styles/liberty',
      /** Google OAuth web client ID; empty hides "Continue with Google". */
      googleClientId: ''
    }
  },

  app: {
    head: {
      htmlAttrs: { lang: 'zh-Hant-TW' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#1d2b24' }
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }
      ]
    },
    pageTransition: { name: 'page', mode: 'out-in' }
  },

  i18n: {
    baseUrl: siteUrl,
    defaultLocale: 'zh-TW',
    strategy: 'prefix_except_default',
    locales: [
      { code: 'zh-TW', language: 'zh-TW', name: '繁體中文', file: 'zh-TW.json' },
      { code: 'en', language: 'en', name: 'English', file: 'en.json' }
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'wl_locale', redirectOn: 'root', alwaysRedirect: false }
  },

  vite: {
    plugins: [tailwindcss()],
    // maplibre-gl v6 is ESM and resolves its Web Worker via import.meta.url — pre-bundling breaks that.
    optimizeDeps: { exclude: ['maplibre-gl'] },
    // HYDRATION_DEBUG=1 nuxt build → production bundle that explains hydration mismatches.
    define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: process.env.HYDRATION_DEBUG === '1' }
  },

  typescript: {
    tsConfig: { compilerOptions: { noUncheckedIndexedAccess: true } }
  },

  // v1 URLs
  routeRules: {
    '/home': { redirect: { to: '/', statusCode: 301 } },
    '/help': { redirect: { to: '/about', statusCode: 301 } }
  },

  devServer: { port: 5173 }
})
