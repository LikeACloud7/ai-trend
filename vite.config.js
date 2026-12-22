import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Puts the first screen's data inside index.html, so it shows without waiting for another request.
const startData = {
  name: 'start-data',
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: { type: 'application/json', id: 'start-data' },
      children: readFileSync('public/data/start.json', 'utf8').replaceAll('<', '\\u003c'),
      injectTo: 'body-prepend',
    },
  ],
};

export default defineConfig({
  // Relative asset and data paths, so the build works at a domain root and under a sub-path such as /ai-trend/.
  base: './',
  plugins: [react(), startData],
  server: {
    port: 5173,
  },
});
