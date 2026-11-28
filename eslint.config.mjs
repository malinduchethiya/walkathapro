import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  {
    ignores: [
      "dist/**/*",
      ".next/**/*",
      ".open-next/**/*",
      ".data/**/*",
      "node_modules/**/*",
      ".playwright-cli/**/*",
    ],
  },
  {
    extends: [...next],
  },
]);
