import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const dependencies = [
  'three',
  '@fontsource-variable/unbounded',
  '@fontsource-variable/golos-text',
  '@fontsource/ibm-plex-mono',
]

const licenseNotices = {
  name: 'license-notices',
  apply: 'build',
  async transformIndexHtml(html) {
    const project = await readFile(new URL('../LICENSE', import.meta.url), 'utf8')
    const notices = await Promise.all(dependencies.map(async name => {
      const license = await readFile(new URL(`./node_modules/${name}/LICENSE`, import.meta.url), 'utf8')
      return `${name}\n${license.trim()}`
    }))
    return `${html}\n<!-- Project license\n${project.trim()}\n\nBundled dependencies\n${notices.join('\n\n')}\n-->\n`
  },
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'offline' ? [licenseNotices, viteSingleFile()] : [licenseNotices],
  build: { outDir: mode === 'offline' ? 'dist/offline' : 'dist' },
}))
