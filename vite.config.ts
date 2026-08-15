import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // LAN access from phone: http://<Mac-IP>:5173
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
        // CV scan can take several minutes
        timeout: 600_000,
        proxyTimeout: 600_000,
      },
    },
  },
});
