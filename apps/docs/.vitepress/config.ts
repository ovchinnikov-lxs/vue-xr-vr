import { defineConfig } from 'vitepress'
import { templateCompilerOptions } from '@tresjs/core'

const components = [
  ['Layout', ['XrScene', 'XrPanel', 'XrWindow', 'XrArc', 'XrDialog', 'XrOrnament', 'XrPopover', 'XrPopupLayer', 'XrBox', 'XrText']],
  ['Controls', ['XrButton', 'XrIcon', 'XrToggle', 'XrCheckbox', 'XrRadioGroup', 'XrSlider', 'XrProgress', 'XrMediaPlayer', 'XrTabs', 'XrList', 'XrSelect', 'XrTooltip']],
  ['Data', ['XrVirtualList', 'XrTable']],
  ['Text input', ['XrTextField', 'XrNumberInput', 'XrKeyboard']],
  ['Mixed reality', ['XrFollow', 'XrBillboard', 'XrPlanes', 'XrAnchor', 'XrHandMenu']],
  ['3D objects', ['XrTransformHandles']],
  ['Feedback', ['XrToaster', 'XrNotificationCenter']],
  ['App', ['XrThemeProvider', 'XrEnterButton', 'XrExitButton', 'XrSessionMenu']],
] as const

export default defineConfig({
  title: 'vue-xr-ui',
  description: 'Vue components for VR and mixed-reality interfaces on the web.',
  cleanUrls: true,
  lastUpdated: true,
  // TresJS elements (<TresMesh>…) in live demos are custom elements to Vue.
  vue: { ...templateCompilerOptions },
  vite: { ssr: { noExternal: ['vue-xr-ui', '@vue-xr-ui/tokens'] } },
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Components', link: '/components/' },
      { text: 'Patterns', link: '/patterns/' },
      { text: 'API', link: '/reference/composables' },
      { text: 'Demo', link: 'https://vue-xr-ui-home.vercel.app' },
      { text: 'Playground', link: 'https://vue-xr-vr.vercel.app' },
      { text: 'Article', link: '/articles/building-a-webxr-ui-kit' },
      { text: 'Roadmap', link: 'https://github.com/ovchinnikov-lxs/vue-xr-vr/milestones' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            { text: 'What is vue-xr-ui', link: '/guide/what-is' },
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Nuxt', link: '/guide/nuxt' },
            { text: 'Core concepts', link: '/guide/concepts' },
            { text: 'Input', link: '/guide/input' },
            { text: 'Theming', link: '/guide/theming' },
            { text: 'Your own design language', link: '/guide/design-systems' },
            { text: 'Build your own look', link: '/guide/custom-look' },
            { text: 'Text and voice input', link: '/guide/text-input' },
            { text: 'Mixed reality', link: '/guide/mixed-reality' },
            { text: 'Performance', link: '/guide/performance' },
            { text: 'Accessibility', link: '/guide/accessibility' },
            { text: 'Testing on a Quest', link: '/guide/quest' },
            { text: 'Testing in an emulator', link: '/guide/testing' },
          ],
        },
      ],
      '/patterns/': [
        {
          text: 'Patterns',
          items: [
            { text: 'Overview', link: '/patterns/' },
            { text: 'Dashboard', link: '/patterns/dashboard' },
            { text: 'Multi-window workspace', link: '/patterns/workspace' },
            { text: 'Contextual panels', link: '/patterns/contextual' },
          ],
        },
      ],
      '/reference/': [
        {
          text: 'API reference',
          items: [
            { text: 'Plugin and setup', link: '/reference/plugin' },
            { text: 'Composables', link: '/reference/composables' },
            { text: 'Tokens', link: '/reference/tokens' },
          ],
        },
      ],
      '/components/': components.map(([text, names]) => ({
        text,
        items: names.map((name) => ({ text: `&lt;${name}&gt;`, link: `/components/${name}` })),
      })),
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/ovchinnikov-lxs/vue-xr-vr' }],
    editLink: { pattern: 'https://github.com/ovchinnikov-lxs/vue-xr-vr/edit/main/apps/docs/:path' },
    search: { provider: 'local' },
    footer: { message: 'MIT License' },
  },
})
