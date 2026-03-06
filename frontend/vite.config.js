import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Port 3001 is in Google OAuth's allowed javascript_origins list.
    // Falls back to 3002 automatically if 3001 is busy — also allowed.
    port: 3001,
    strictPort: false,
    open: true
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom']
  }
})