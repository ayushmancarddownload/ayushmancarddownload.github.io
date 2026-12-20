import { defineConfig } from 'astro/config';

// Custom domain (postbnao.com) ke root par site chalti hai, isliye base '/' hai.
export default defineConfig({
  site: 'https://postbnao.com',
  base: '/',
});
