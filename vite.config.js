import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

// Load environment variables
import { loadEnv } from 'vite'

export default ({ mode }) => {
  // Load env vars
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = env.VITE_FRAPPE_API_URL


  return defineConfig({
    plugins: [vue()],
    envDir: '.',
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3000,
      proxy: {
        '^/api': {
          target: apiUrl,
          changeOrigin: true,
          secure: false,
        },
         // proxy rule for private files
        '^/private/files': {
          target: apiUrl,
          changeOrigin: true,
          secure: false,
        },
        // Proxy for socket.io
        '^/socket.io': {
          target: apiUrl,
          ws: true, // Enable websocket proxy
          changeOrigin: true,
          secure: false,
        }
      }
    },
    optimizeDeps: {
      include: ['socket.io-client']
    },
    build: {
      commonjsOptions: {
        include: [/socket.io-client/, /node_modules/]
      }
    }
  })
}