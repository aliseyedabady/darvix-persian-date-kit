import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  build: {
    lib: {
      entry: {
        index: path.resolve(__dirname, 'src/index.ts'),
        'react-hook-form': path.resolve(__dirname, 'src/react-hook-form.tsx'),
      },
      name: 'DarvixPersianDateKit',
      formats: ['es', 'cjs'],
      fileName: (format, entryName) => {
        const base = entryName === 'index' ? 'index' : entryName
        return `${base}.${format === 'es' ? 'mjs' : 'cjs'}`
      },
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react-hook-form',
        'dayjs',
        'jalaliday',
        'jalaliday/dayjs',
        /^dayjs\/.*/,
        /^jalaliday\/.*/,
      ],
      output: [
        {
          format: 'es',
          entryFileNames: '[name].mjs',
          chunkFileNames: 'shared.mjs',
          interop: 'auto',
        },
        {
          format: 'cjs',
          entryFileNames: '[name].cjs',
          chunkFileNames: 'shared.cjs',
          exports: 'named',
          interop: 'auto',
        },
      ],
    },
    // Ensure we don't minify in a way that creates extra chunks
    minify: 'esbuild',
  },
})
