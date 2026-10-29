import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    // Tăng ngưỡng cảnh báo chunk lên 600KB
    chunkSizeWarningLimit: 600,
    // Bật tree-shaking mạnh
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,  // Loại bỏ console.log trong production
        drop_debugger: true,
        pure_funcs: ['console.warn', 'console.info'],
      },
    },
    rollupOptions: {
      output: {
        // Phân tách thủ công các thư viện nặng thành chunk riêng
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-maplibre': ['maplibre-gl'],
          'vendor-three': ['three'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 3000,
    open: false,
    host: true,
  },
});
