import { readData } from '../../lib/site';
import { bibtex, pubKey } from '../../lib/publications';

export function getStaticPaths() {
  const entries = readData<any[]>('publications.yml').map(p => ({
    params: { key: pubKey(p) }, props: { text: bibtex(p) },
  }));
  if (new Set(['all', ...entries.map(e => e.params.key)]).size !== entries.length + 1)
    throw new Error('Duplicate or reserved BibTeX key');
  return [...entries, {
    params: { key: 'all' }, props: { text: entries.map(e => e.props.text).join('\n') },
  }];
}

export function GET({ props }: { props: { text: string } }) {
  return new Response(props.text, {
    headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' },
  });
}
