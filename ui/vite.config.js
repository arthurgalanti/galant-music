import {defineConfig} from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins:[tailwindcss()],
  build:{outDir:"../MusicRemote/Web",emptyOutDir:true,
    rollupOptions:{output:{entryFileNames:"app.js",assetFileNames:"app.[ext]"}}}
});
