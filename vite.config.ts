import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the build works from any folder or host
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
