var _a;
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
var base = (_a = process.env.VITE_BASE) !== null && _a !== void 0 ? _a : "/";
export default defineConfig({
    base: base,
    plugins: [react()],
    build: {
        chunkSizeWarningLimit: 3000,
    },
    server: {
        proxy: {
            "/api": {
                target: "http://localhost:4000",
                changeOrigin: true,
            },
        },
    },
});
