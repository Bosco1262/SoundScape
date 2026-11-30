import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    port: 5173,
    proxy: {
      '/v1': 'http://localhost:4000'
    }
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    proxy: { '/v1': 'http://localhost:4000' }
  },
  build: {
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
          map: ['maplibre-gl'],
          charts: ['recharts']
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      reporter: ['text', 'html'],
      include: [
        'src/features/location/geo.ts',
        'src/features/playback/playbackMachine.ts',
        'src/features/playback/AudioController.ts'
      ],
      clean: false,
      thresholds: { statements: 100, branches: 96, functions: 93, lines: 100 }
    }
  }
});
