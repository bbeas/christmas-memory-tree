import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build, type Plugin } from 'vite'

// Build the same app in read-only mode. Keep this second bundle out of the
// homepage so only people exporting a card download it.
async function template() {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    define: { __CARD__: 'true' },
    build: {
      write: false,
      modulePreload: false,
      assetsInlineLimit: file => /\.woff2?$/.test(file),
      rollupOptions: {
        input: 'src/main.ts',
        output: { inlineDynamicImports: true },
      },
    },
  })
  if (Array.isArray(result) || !('output' in result)) throw Error('Unexpected card build')
  const js = result.output.find(file => file.type === 'chunk' && file.isEntry)
  const css = result.output.find(file => file.type === 'asset' && file.fileName.endsWith('.css'))
  if (js?.type !== 'chunk' || css?.type !== 'asset' || js.imports.length || js.dynamicImports.length)
    throw Error('The card needs one self-contained script and stylesheet')

  // The active gilt background is procedural. Omit the three hidden themes' images.
  const style = css.source.toString().replace(/url\([^)]*\.jpg["']?\)/g, 'none')
  const script = js.code.replace(/<\/script/gi, '<\\/script')
  const wasm = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal'
  const resources = [wasm + '.js', wasm + '.wasm', 'public/gesture_recognizer.task']
    .map(path => gzipSync(readFileSync(path)).toString('base64'))
    .map(data => `<script type="application/octet-stream" class="gesture-resource">${data}</script>`)
    .join('')
  return readFileSync('index.html', 'utf8')
    .replace('</head>', () => `<style>${style}</style></head>`)
    .replace('<script type="module" src="/src/main.ts"></script>', () =>
      `<!--album-->${resources}<script type="module">${script}</script>`)
}

export function cardTemplate(): Plugin {
  const path = '/card-template.txt'
  return {
    name: 'card-template',
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: path.slice(1), source: await template() })
    },
    configureServer(server) {
      server.middlewares.use(path, async (_req, res, next) => {
        try {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(await template())
        } catch (error) {
          next(error)
        }
      })
    },
  }
}
