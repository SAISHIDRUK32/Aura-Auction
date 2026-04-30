import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import type { IncomingMessage, ServerResponse } from 'http'
import { fileURLToPath } from 'url'

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
    (() => {
      const __filename = fileURLToPath(import.meta.url)
      const __dirname = path.dirname(__filename)
      return {
        name: 'agent-debug-log-ingest',
        configureServer(server: any) {
          server.middlewares.use('/__agent_debug_log', (req: IncomingMessage, res: ServerResponse) => {
            if (req.method !== 'POST') {
              res.statusCode = 405
              res.end('Method Not Allowed')
              return
            }

            let raw = ''
            req.on('data', (chunk) => {
              raw += chunk
              if (raw.length > 1024 * 1024) {
                res.statusCode = 413
                res.end('Payload Too Large')
                req.destroy()
              }
            })

            req.on('end', () => {
              const diagnosticsPath = path.resolve(__dirname, './debug-16347f.middleware.log')
              try {
                fs.appendFileSync(
                  diagnosticsPath,
                  `[${new Date().toISOString()}] recv: method=${String(req.method)} contentType=${String(req.headers['content-type'] || '')} len=${raw.length} preview=${JSON.stringify(String(raw).slice(0, 80))}\n`,
                  { encoding: 'utf8' }
                )
              } catch {
                // ignore
              }
              try {
                // Best-effort validation: only accept JSON objects.
                const parsed = JSON.parse(raw || '{}')
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                  res.statusCode = 400
                  res.end('Bad Request')
                  return
                }

                const line = JSON.stringify(parsed) + '\n'
                const logPathRepoRoot = path.resolve(__dirname, '../debug-16347f.log')
                const logPathFrontend = path.resolve(__dirname, './debug-16347f.log')

                // Write both: repo root is the intended path; frontend is a fallback for diagnosis.
                fs.appendFileSync(logPathFrontend, line, { encoding: 'utf8' })
                fs.appendFileSync(logPathRepoRoot, line, { encoding: 'utf8' })

                res.statusCode = 204
                res.end()
                return
              } catch (e: any) {
                try {
                  fs.appendFileSync(
                    diagnosticsPath,
                    `[${new Date().toISOString()}] error: ${String(e?.message || e)} raw_preview: ${JSON.stringify(String(raw).slice(0, 300))}\n`,
                    { encoding: 'utf8' }
                  )
                } catch {
                  // ignore
                }
              }

              res.statusCode = 500
              res.end('debug log middleware failed')
            })
          })
        },
      }
    })(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
