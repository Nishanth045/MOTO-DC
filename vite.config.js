import os from 'node:os'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function backendProxyErrorHandler(proxy) {
  proxy.on('error', (_err, _req, res) => {
    if (res && !res.headersSent) {
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          success: false,
          error: {
            code: 'BACKEND_NOT_RUNNING',
            message:
              'Backend server is not running on port 5000. Please start it in your terminal: npm run server',
          },
        })
      )
    }
  })
}

export default defineConfig({
  plugins: [react()],
  // Keep Vite cache outside OneDrive-synced folders to avoid Windows EPERM file-lock errors
  cacheDir: path.join(os.tmpdir(), 'motodc-vite-cache'),
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure: backendProxyErrorHandler,
      },
      '/health': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure: backendProxyErrorHandler,
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure: backendProxyErrorHandler,
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
})
