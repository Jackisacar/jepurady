import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps asset paths relative so the build works under any
// GitHub Pages subpath (https://user.github.io/<repo>/) without configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
})
