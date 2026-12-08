import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  globalIgnores(["public/sw.js", "public/sw.js.map", "public/swe-worker-*.js"]),
  {
    extends: [...next],
  },
]);

