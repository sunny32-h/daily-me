import {
  createAppleSplashScreens,
  defineConfig,
  minimal2023Preset,
} from '@vite-pwa/assets-generator/config'

const base = process.env.BASE ?? '/'

export default defineConfig({
  headLinkOptions: { preset: '2023', basePath: base },
  preset: {
    ...minimal2023Preset,
    apple: { sizes: [180], padding: 0.1, resizeOptions: { background: '#FFE4EE' } },
    maskable: { sizes: [512], padding: 0.2, resizeOptions: { background: '#FFE4EE' } },
    appleSplashScreens: createAppleSplashScreens(
      {
        padding: 0.4,
        resizeOptions: { background: '#FFF6FA', fit: 'contain' },
        darkResizeOptions: { background: '#221B33', fit: 'contain' },
        linkMediaOptions: { log: false, addMediaScreen: true, basePath: base, xhtml: false },
        png: { compressionLevel: 9, quality: 70 },
      },
      ['iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 14 Plus', 'iPhone 13 mini', 'iPhone SE 4.7"'],
    ),
  },
  images: ['public/bong-icon.svg'],
})
