import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const toPort = (value) => {
  const port = Number(value)
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : null
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Ports come from API_PORT / WEB_PORT: the shell environment, then frontend/.env, then
  // backend/.env (where `npm run setup` puts them), then 3000/3001.
  const sources = [process.env, loadEnv(mode, process.cwd(), ''), loadEnv(mode, '../backend', '')]
  const pick = (...keys) => {
    for (const env of sources) for (const key of keys) if (toPort(env[key])) return toPort(env[key])
    return null
  }
  const apiPort = pick('API_PORT', 'PORT') ?? 3000
  const webPort = pick('WEB_PORT') ?? 3001

  // Without an explicit VITE_API_URL the shop talks to the local API on API_PORT
  if (!process.env.VITE_API_URL && !loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL) {
    process.env.VITE_API_URL = `http://localhost:${apiPort}`
  }

  return {
    plugins: [react()],
    server: {
      // The API's default CORS_ORIGINS/FRONTEND_URL and Google OAuth's allowed JavaScript
      // origins use http://localhost:WEB_PORT. strictPort makes Vite stop with a clear error
      // instead of silently moving to another port.
      port: webPort,
      strictPort: true,
      open: false
    },
    preview: {
      port: webPort,
      strictPort: true
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom']
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      css: false,
    },
  }
})
