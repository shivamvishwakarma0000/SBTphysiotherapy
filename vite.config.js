import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import fs from "fs";
import path from "path";

const currentBuildTime = Date.now();
const currentBuildId = `${currentBuildTime}-${Math.random().toString(36).slice(2, 8)}`;

function versionPlugin() {
  return {
    name: "version-generator-plugin",
    buildStart() {
      const data = {
        buildTime: currentBuildTime,
        buildId: currentBuildId,
        date: new Date().toISOString()
      };
      try {
        fs.writeFileSync(
          path.resolve(__dirname, "public/version.json"),
          JSON.stringify(data, null, 2)
        );
      } catch (e) {
        console.warn("Could not write public/version.json:", e);
      }
    }
  };
}

export default defineConfig({
  define: {
    __APP_BUILD_TIME__: JSON.stringify(currentBuildTime),
    __APP_BUILD_ID__: JSON.stringify(currentBuildId)
  },
  plugins: [react(), versionPlugin()],
  server: {
    host: "127.0.0.1",
    port: 5010,
    proxy: {
      "/api": "http://127.0.0.1:5174"
    }
  },
  preview: {
    host: "127.0.0.1",
    proxy: {
      "/api": "http://127.0.0.1:5174"
    }
  }
});
