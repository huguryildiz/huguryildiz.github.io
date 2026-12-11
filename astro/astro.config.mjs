// Astro configuration for the port of huguryildiz.com
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

// Repository root (the folder above this one), fixed here so builds work from any working directory
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  // Canonical origin used for canonical and og:url links
  site: 'https://huguryildiz.com',
  // Every page is served as /path/ ; the addresses predate this build and stay as they are
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Collapse whitespace like the Jekyll compress layout did
  compressHTML: true,
  // Curly quotes and dashes, as kramdown produced them
  // No syntax colouring: the site CSS has none, and Jekyll's rouge spans were unstyled
  markdown: { smartypants: true, syntaxHighlight: false },
  // Build-time constant for code that reads files from disk (sitemap PDF list)
  vite: { define: { __REPO_ROOT__: JSON.stringify(REPO_ROOT) } },
});
