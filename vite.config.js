import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The menu, prices, offers and orders live in the Cake Magic CRM.
// In development /api goes to the CRM API on port 5010. In production set VITE_API_BASE
// to the CRM's public address (and add this site's address to WEBSITE_ORIGINS on the CRM).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:5010',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://127.0.0.1:5010',
    },
  },
});
