import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// Vite serves the React app and forwards /api calls to the local Python service.
export default defineConfig({
  plugins: [tailwindcss()],
  // Ensure JSX uses React's automatic runtime in both dev and production builds.
  esbuild: { jsx: 'automatic' },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
