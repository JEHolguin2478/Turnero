import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// La app compilada queda en /Turnero/app y el API en /Turnero/api (Apache de XAMPP).
// En desarrollo (npm run dev) Vite reenvía /api al Apache local.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  build: { outDir: "../app", emptyOutDir: true },
  server: {
    proxy: {
      "/api": { target: "http://localhost", rewrite: (path) => `/Turnero${path}` },
    },
  },
});
