import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    // ------------------------------------------------------------------
    //  PROXY HACIA EL BACKEND
    // ------------------------------------------------------------------
    // El frontend corre en el puerto 5173 y el backend en el 3100. Si el
    // navegador llamara directamente al 3100 se quejaría por CORS: es una
    // norma de seguridad que impide que una web pida datos a otro origen
    // distinto sin permiso.
    //
    // Con este proxy, el navegador cree que todo está en el mismo sitio:
    // pide "/api/pokemon" al 5173 y Vite lo reenvía al 3100 por detrás.
    // Así el código del frontend no necesita saber en qué puerto vive el
    // servidor, y en producción funciona igual sin tocar nada.
    proxy: {
      '/api': {
        target: 'http://localhost:3100',
        changeOrigin: true,
      },
    },
  },
})
