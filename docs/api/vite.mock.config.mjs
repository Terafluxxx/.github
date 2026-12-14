import config from '../../frontend/vite.config.js'

export default {
  ...config,
  server: {
    ...config.server,
    proxy: {
      '/api/v1': {
        target: 'http://127.0.0.1:4010',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/v1(?=\/)/, ''),
      },
    },
  },
}
