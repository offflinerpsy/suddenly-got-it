import { rename } from 'node:fs/promises'
import { build } from 'vite'

await build({ mode: 'offline' })
await rename('dist/offline/index.html', 'dist/offline/vnezapno-ponyal-vse.html')
