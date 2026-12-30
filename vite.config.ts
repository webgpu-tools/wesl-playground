import { defineConfig, type Plugin } from 'vite'
import solid from 'vite-plugin-solid'
import wasm from 'vite-plugin-wasm'
// import devtools from 'solid-devtools/vite';

// Keep local server headers in sync with public/_headers on the live site.
const headers = {
  // Isolate the playground from windows on other sites.
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Require permission to embed resources from other sites. Together, these
  // two headers let the shader analyzer use shared memory.
  'Cross-Origin-Embedder-Policy': 'require-corp',
  // Prevent host scripts from opening another site inside the preview.
  'Content-Security-Policy': "frame-src 'none'",
}

// Adds a `?js` import that gives you a file's code as a string, with TypeScript
// already converted to JavaScript: `import source from './gpu.ts?js'`.
//
// The Rendered iframe has no network access, so the playground has to put the
// code of gpu.ts directly into the iframe's page. Vite's built-in `?raw` import
// also gives a string, but leaves it as TypeScript, which browsers can't run.
const jsSource: Plugin = {
  name: 'js-source',
  enforce: 'post',
  transform(code, id) {
    if (!id.endsWith('?js')) return
    return { code: `export default ${JSON.stringify(code)}`, map: null }
  },
}

export default defineConfig({
  optimizeDeps: {
    // Scan only index.html for dependencies. The preview supplies the imports
    // in frame.html when it runs.
    entries: ['index.html'],
    exclude: ['wesl-rs-web', 'wgsl-analyzer-web'],
  },
  plugins: [
    // devtools(),
    wasm(),
    solid(),
    jsSource,
  ],
  server: {
    port: 3000,
    headers,
    fs: {
      // here we allow the dev server to access files outside of the project root.
      // This is currently only needed when using a `file:` dependency for `wesl-rs-web` or
      // `wgsl-analyzer-web`, which would be linked to folders outside the root.
      strict: false
    }
  },
  preview: {
    headers,
  },
  build: {
    target: 'esnext',
  },
  // wgsl-analyzer-web's worker loads the emscripten glue with a dynamic import,
  // which needs code splitting.
  worker: {
    format: 'es',
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
      },
    },
  },
})
