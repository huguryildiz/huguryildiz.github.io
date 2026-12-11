// sitemap.xml: posts, pages and published PDFs, in the order jekyll-sitemap wrote them
import fs from 'node:fs';
import path from 'node:path';
import { SITE, REPO_ROOT, livePosts, postDate, xmlschema, xmlEscape } from '../lib/site';

// Pages in source-file order; 404 is left out as it was (sitemap: false)
const PAGES = ['/cv/', '/', '/publications/', '/research/', '/service/', '/software/',
  '/stats/', '/students/', '/teaching/', '/terms/', '/writing/'];

// Every PDF under public/files/, with its file modification time
function pdfs(): { url: string; mtime: Date }[] {
  // URLs are relative to the published folder, so /files/... stays /files/...
  const pub = path.join(REPO_ROOT, 'public');
  const root = path.join(pub, 'files');
  const out: { url: string; mtime: Date }[] = [];
  // Walk the folder tree, skipping dotfiles as Jekyll did
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith('.')) continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.toLowerCase().endsWith('.pdf')) {
        out.push({ url: '/' + path.relative(pub, full).split(path.sep).join('/'), mtime: fs.statSync(full).mtime });
      }
    }
  };
  walk(root);
  return out;
}

export async function GET() {
  // Oldest post first, each with its date (or last_modified_at) as lastmod
  const posts = (await livePosts()).reverse();
  const urls: string[] = [];
  for (const p of posts) {
    const lastmod = p.data.last_modified_at ?? postDate(p.id, p.data.date);
    urls.push(`<url>\n<loc>${xmlEscape(`${SITE.url}/writing/${p.id}/`)}</loc>\n<lastmod>${xmlschema(lastmod)}</lastmod>\n</url>`);
  }
  for (const page of PAGES) urls.push(`<url>\n<loc>${SITE.url}${page}</loc>\n</url>`);
  for (const f of pdfs()) urls.push(`<url>\n<loc>${xmlEscape(SITE.url + f.url)}</loc>\n<lastmod>${xmlschema(f.mtime)}</lastmod>\n</url>`);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
