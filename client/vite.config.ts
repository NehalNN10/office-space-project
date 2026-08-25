import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // Expose to Docker container network
    port: 5173,
    watch: {
      usePolling: true, // Ensures file change detection works in Docker on macOS/Windows
    },
  },
})
