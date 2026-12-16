import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
export default defineConfig({
  plugins: [vue()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    target: "es2018",
    emptyOutDir: false,
    outDir: "../../sync/web",
    lib: {
      entry: "src/sync-web.js",
      name: "ZenithSync",
      formats: ["iife"],
      fileName: () => "sync.js",
      cssFileName: "sync",
    },
  },
});
