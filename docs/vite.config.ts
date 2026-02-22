import mdx from "@mdx-js/rollup";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import remarkGfm from "remark-gfm";

export default defineConfig({
  plugins: [
    mdx({
      providerImportSource: "@mdx-js/react",
      remarkPlugins: [remarkGfm],
    }),
    react({ include: /\\.(mdx|js|jsx|ts|tsx)$/ }),
    tailwindcss(),
  ],
});
