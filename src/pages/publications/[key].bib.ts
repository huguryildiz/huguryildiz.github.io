import { readData, SITE } from '../../lib/site';
import { parseAuthors, pubKey } from '../../lib/publications';

export function getStaticPaths() {
  return readData<any[]>('publications.yml').map(p => ({
    params: { key: pubKey(p) }, props: { p },
  }));
}

export function GET({ params: { key }, props: { p } }) {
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
  return new Response(`@${conference ? 'inproceedings' : 'article'}{${key},\n${body}\n}\n`,
    { headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' } });
}
