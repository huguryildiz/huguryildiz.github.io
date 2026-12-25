// Astro configuration for the port of huguryildiz.com
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

// Repository root (this folder), fixed here so builds work from any working directory
const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  // Canonical origin used for canonical and og:url links
  site: 'https://huguryildiz.com',
  // Every page is served as /path/ ; the addresses predate this build and stay as they are
  trailingSlash: 'always',
  // Addresses of the former site, sent to the page that now holds their content
  redirects: {
    '/about/': '/',
    '/news/': '/',
    '/experience/': '/cv/',
    '/services/': '/service/',
    '/research-preview/': '/research/',
  },
  build: { format: 'directory' },
  // Collapse whitespace between the tags
  compressHTML: true,
  // Curly quotes and dashes are on by default
  // No syntax colouring: the site CSS has no rules for it
  markdown: { syntaxHighlight: false },
  // Build-time constant for code that reads files from disk (sitemap PDF list)
  vite: { define: { __REPO_ROOT__: JSON.stringify(REPO_ROOT) } },
});
