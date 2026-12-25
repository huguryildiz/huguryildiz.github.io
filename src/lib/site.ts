// Site constants, shared data files and small formatting helpers
import yaml from 'js-yaml';

// Site-wide values for the metadata
export const SITE = {
  url: 'https://huguryildiz.com',
  name: 'Huseyin Ugur Yildiz',
  locale: 'en_US',
  ogImage: '/assets/images/og-default.jpg',
  // Fallback for the footer date when the CI stamp file is absent
  contentLastUpdated: '2026-12-12',
  // Profiles that resolve to the same person; each is linked from /cv/
  sameAs: [
    'https://orcid.org/0000-0002-1556-2634',
    'https://scholar.google.com/citations?user=nQwHS1gAAAAJ',
    'https://www.scopus.com/authid/detail.uri?authorId=56242674200',
    'https://www.webofscience.com/wos/author/record/S-6587-2016',
    'https://www.linkedin.com/in/huguryildiz/',
    'https://github.com/huguryildiz',
    'https://www.researchgate.net/profile/Huseyin-Yildiz-3',
  ],
};

// Shared YAML files, bundled at build time; paths resolve from this file, not the working directory
const DATA = import.meta.glob('../../data/**/*.{yml,json}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Raw post sources, used only to read the date exactly as written
const POSTS = import.meta.glob('../content/writing/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Read one YAML or JSON file from the shared data folder (metrics/ for the fetched snapshots)
export function readData<T = any>(name: string): T {
  // The same files feed the CV PDF renderer and the metrics scripts
  const src = DATA[`../../data/${name}`];
  if (src === undefined) throw new Error(`data/${name} not found`);
  return (name.endsWith('.json') ? JSON.parse(src) : yaml.load(src)) as T;
}

// Date the CI stamps into data/site_build.yml, else the configured fallback
export function siteUpdated(): string {
  // The stamp holds a full ISO timestamp; keep only the calendar day
  if (DATA['../../data/site_build.yml'] !== undefined) {
    const d = readData<{ updated_at?: string }>('site_build.yml');
    if (d?.updated_at) return String(d.updated_at).slice(0, 10);
  }
  return SITE.contentLastUpdated;
}

// A post's date: the plain YYYY-MM-DD string when no time was written, else the parsed instant
export function postDate(slug: string, parsed: Date): Date | string {
  // Find the source file whose name ends in -<slug>.md and read its date line
  const key = Object.keys(POSTS).find((k) => k.endsWith(`-${slug}.md`));
  const m = key ? /^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m.exec(POSTS[key]) : null;
  return m ? m[1] : parsed;
}

// Istanbul wall-clock parts (UTC+3 all year since 2016); a YYYY-MM-DD string is local midnight
function local(d: Date | string): [number, number, number, number, number, number] {
  if (typeof d === 'string') {
    const [y, m, day] = d.slice(0, 10).split('-').map(Number);
    return [y, m, day, 0, 0, 0];
  }
  // Shift the instant to Istanbul time and read it back with the UTC getters
  const t = new Date(d.getTime() + 3 * 3600 * 1000);
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(),
    t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds()];
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// ISO 8601 date and time in the Europe/Istanbul site timezone
export function xmlschema(d: Date | string): string {
  const [y, m, day, hh, mm, ss] = local(d);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${y}-${p(m)}-${p(day)}T${p(hh)}:${p(mm)}:${p(ss)}+03:00`;
}

// ISO calendar day, YYYY-MM-DD
export function isoDay(d: Date | string): string {
  return xmlschema(d).slice(0, 10);
}

// "%B %-d, %Y", e.g. November 23, 2026
export function longDate(d: Date | string): string {
  const [y, m, day] = local(d);
  return `${MONTHS[m - 1]} ${day}, ${y}`;
}

// "%b %-d, %Y", e.g. Nov 23, 2026
export function shortDate(d: Date | string): string {
  const [y, m, day] = local(d);
  return `${MONTHS[m - 1].slice(0, 3)} ${day}, ${y}`;
}

// "%B %Y", e.g. November 2026
export function monthYear(d: Date | string): string {
  const [y, m] = local(d);
  return `${MONTHS[m - 1]} ${y}`;
}

// Typographic quotes and dashes for titles and descriptions in the metadata
export function smartify(s: string): string {
  return s
    .replace(/---/g, '—').replace(/--/g, '–').replace(/\.\.\./g, '…')
    // A quote at the start or after a space or bracket opens; any other closes
    .replace(/(^|[\s([{])"/g, '$1“').replace(/"/g, '”')
    .replace(/(^|[\s([{])'/g, '$1‘').replace(/'/g, '’');
}

// JSON for a <script type="application/ld+json"> body; "<" is escaped so no string can close the tag
export function ldJson(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

// Reading time at 200 words a minute, from the whitespace-separated tokens of the rendered HTML.
// Tags count as tokens. Inline code is counted with a two-word class, which adds two tokens for
// each piece; without it the published "min read" values would change.
export function readMinutes(html: string): number {
  const counted = html.replace(/<code>/g, '<code class="language-plaintext highlighter-rouge">');
  const words = counted.trim().split(/\s+/).filter(Boolean).length;
  return Math.floor(words / 200) + 1;
}

// Plain text of a post excerpt, cut to n words
export function excerptText(s: string, n = 34): string {
  // Drop tags and line breaks, then keep the first n words
  const plain = s.replace(/<[^>]*>/g, '').replace(/[\r\n]/g, '');
  const words = plain.split(/\s+/).filter(Boolean);
  // A text of exactly n words also gets the ellipsis
  return words.length >= n ? words.slice(0, n).join(' ') + '...' : words.join(' ');
}

// Use an src/fragments file: drop its {% comment %} blocks and resolve {{ '/path' | relative_url }}
export function liquidLite(src: string): string {
  return src
    .replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, '')
    .replace(/\{\{\s*'([^']+)'\s*\|\s*relative_url\s*\}\}/g, '$1');
}

// Slug: lowercase, runs of non-alphanumerics become one hyphen
export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}

// Repository root, set in astro.config.mjs
declare const __REPO_ROOT__: string;
export const REPO_ROOT: string = __REPO_ROOT__;

// Published Writing posts, newest first (published and not dated in the future)
export async function livePosts() {
  const { getCollection } = await import('astro:content');
  const { isLive } = await import('../content.config');
  return (await getCollection('writing', isLive)).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// Escape text for XML element content and attribute values
export function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Absolute URL: root-relative paths get the site origin, absolute URLs stay as they are
export function absUrl(u: string): string {
  return new URL(u, SITE.url + '/').href;
}
