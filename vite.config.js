import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative asset and data paths, so the build works at a domain root and under a sub-path such as /ai-trend/.
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
  },
});
