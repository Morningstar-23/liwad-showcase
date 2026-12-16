import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: env.VITE_BASE || (command === 'build' ? '/showcase/' : '/'),
    plugins: [react()],
    server: { host: true, port: 5173 },
    build: { chunkSizeWarningLimit: 1500 },
  };
});