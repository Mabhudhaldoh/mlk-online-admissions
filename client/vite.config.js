
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "client",
  plugins: [react()],

  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,

    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false
      }
    }
  },

  build: {
    outDir: "dist",
    emptyOutDir: true
  }
});
