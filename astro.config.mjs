import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://falah-global.com',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap()],
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
      // Sources are lossless, so this is the only compression pass. Smart
      // subsampling keeps texture in the dark areas of the dusk photography.
      config: { webp: { quality: 92, smartSubsample: true, effort: 5 } },
    },
  },
});
