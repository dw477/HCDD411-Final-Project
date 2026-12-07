import { defineConfig } from "vite"

export default defineConfig({
  server: {
    proxy: {
      "/listings": "http://127.0.0.1:3000",
      "/claims": "http://127.0.0.1:3000",
    },
  },
})
