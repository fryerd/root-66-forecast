import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" so it works on GitHub Pages under /root-66-forecast/
export default defineConfig({ base: "./", plugins: [react()] });
