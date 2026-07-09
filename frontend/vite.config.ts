import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Fully client-side app (browser AI + Supabase). No backend proxy needed.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
