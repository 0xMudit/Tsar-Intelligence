import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";
export default defineConfig({
  base: "./",
  build: { assetsInlineLimit: 0 },
  plugins: [react(), tailwind()],
  resolve: { alias: { "@": path.resolve("src") } },
});
