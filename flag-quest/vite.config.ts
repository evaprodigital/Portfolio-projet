import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({ plugins: [react(), tailwind(), viteSingleFile()], build: { chunkSizeWarningLimit: 4000, assetsInlineLimit: 1e7 }, test: { include: ['tests/*.test.ts'] } })
