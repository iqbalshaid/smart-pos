import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Variables starting with VITE_ or SHEETS_ are available in the app, so Vercel can use either
// VITE_SHEETS_URL / VITE_SHEETS_TOKEN  or  SHEETS_URL / SHEETS_TOKEN.
export default defineConfig({ plugins: [react()], envPrefix: ['VITE_', 'SHEETS_'] })
