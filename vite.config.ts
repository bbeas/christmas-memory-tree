import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Public files keep their names. Give the model the same cache invalidation as Vite assets.
const model = readFileSync(new URL('./public/gesture_recognizer.task', import.meta.url))

export default defineConfig({
  base: './',
  define: {
    __GESTURE_MODEL_VERSION__: JSON.stringify(createHash('sha256').update(model).digest('hex').slice(0, 16)),
  },
})
