import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// On GitHub Pages the site lives under /<repo-name>/; the deploy workflow sets BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  worker: { format: "es" },
});
