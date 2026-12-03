import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // relative paths, so the build works on any static host
  build: { target: "es2022" }, // top-level await in src/main.ts
});
