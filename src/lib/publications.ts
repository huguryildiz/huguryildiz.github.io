import { SITE, slugify } from './site';

// GoatCounter event key and .bib name: the explicit key, else the PDF basename, else the bare DOI, else year + title slug
export function pubKey(p: any): string {
  if (p.key) return p.key;
  if (p.pdf) return p.pdf.split('/').pop().split('.pdf')[0];
  if (p.doi) return p.doi.replace('https://doi.org/', '').replace('http://doi.org/', '').replace('https://dx.doi.org/', '');
  return slugify(`${p.year}-${p.title}`).slice(0, 40);
}

// Split an APA author list ("Akgun, M. B., **Yildiz, H. U.**, & Tavli, B.") into authors in order;
// the site owner is the one wrapped in ** in the YAML. Returns null when the list does not follow
// that pattern.
export function parseAuthors(a: string): { family: string; initials: string; owner: boolean }[] | null {
  const toks = a.replace(/,?\s*&\s*/g, ', ').split(/,\s*/).map((t) => t.trim()).filter(Boolean);
  if (toks.length % 2) return null;
  const out: { family: string; initials: string; owner: boolean }[] = [];
  for (let i = 0; i < toks.length; i += 2) {
    // ** opens on the family name and closes on the initials of the emphasised author
    const owner = toks[i].startsWith('**') && toks[i + 1].endsWith('**');
    const family = toks[i].replaceAll('**', '');
    const initials = toks[i + 1].replaceAll('**', '');
    // Initials such as "H. U." or "Ş."; any letter, upper case first
    if (!/^(\p{Lu}\p{Ll}?\.(\s|-)?)+$/u.test(initials)) return null;
    out.push({ family, initials, owner });
  }
  return out;
}

// The per-paper download, clipboard and complete bibliography share one format.
export function bibtex(p: any): string {
  const key = pubKey(p);
  const authors = parseAuthors(p.authors);
  const conference = p.type === 'confint' || p.type === 'confnat';
  const details = conference
    ? /^pp\. (\d+–\d+), (.+)$/.exec(p.detail)
    : /^(\d+)(?:\((\d+)\))?, (\w+(?:–\d+)?)$/.exec(p.detail);
  if (!authors || !details) throw new Error(`Check publication metadata for ${key}`);

  const escape = (text: string) => text.replace(/[&%$#_]/g, '\\$&');
  const fields = {
    author: authors.map(a => escape(`${a.family}, ${a.initials}`)).join(' and '),
    title: `{${escape(p.title)}}`,
    [conference ? 'booktitle' : 'journal']: escape(p.venue),
    year: p.year,
    month: p.month,
    ...(conference ? { pages: details[1].replace('–', '--'), publisher: escape(details[2]) }
      : { volume: details[1], number: details[2], pages: details[3].replace('–', '--') }),
    doi: p.doi?.replace('https://doi.org/', ''),
    url: p.doi || (p.pdf && SITE.url + p.pdf),
  };
  const body = Object.entries(fields).filter(([, value]) => value)
    .map(([name, value]) => `  ${name} = {${value}}`).join(',\n');
  return `@${conference ? 'inproceedings' : 'article'}{${key},\n${body}\n}\n`;
}
