// feed.xml: Atom feed of the ten newest Writing posts, as jekyll-feed wrote it
import { SITE, livePosts, postDate, xmlschema, xmlEscape, smartify, absUrl } from '../lib/site';

// Feed-level metadata that _config.yml used to provide
const FEED = {
  title: SITE.name,
  subtitle: 'Associate Professor of Electrical Engineering with expertise in operations research and ML/RL-driven network optimization for wireless, underwater, and aerial networks.',
  author: { name: SITE.name, email: 'hugur.yildiz@tedu.edu.tr', uri: 'https://www.tedu.edu.tr/en/huseyin-ugur-yildiz' },
};

// Text inside CDATA cannot contain the closing marker; split it if it ever appears
const cdata = (s: string) => `<![CDATA[${s.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

export async function GET() {
  const posts = (await livePosts()).slice(0, 10);
  const author = `<author><name>${xmlEscape(FEED.author.name)}</name><email>${FEED.author.email}</email><uri>${FEED.author.uri}</uri></author>`;
  const entries = posts.map((p) => {
    const url = xmlEscape(`${SITE.url}/writing/${p.id}/`);
    const date = postDate(p.id, p.data.date);
    const image = xmlEscape(absUrl(p.data.image));
    // Summary: the description without tags and with whitespace collapsed
    const summary = p.data.description.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    // Titles get typographic quotes, as jekyll-feed's smartify gave them
    const title = xmlEscape(smartify(p.data.title));
    return `<entry><title type="html">${title}</title>`
      + `<link href="${url}" rel="alternate" type="text/html" title="${title}" />`
      + `<published>${xmlschema(date)}</published><updated>${xmlschema(p.data.last_modified_at ?? date)}</updated>`
      + `<id>${url.replace(/\/$/, '')}</id>`
      + `<content type="html" xml:base="${url}">${cdata(p.rendered?.html ?? '')}</content>`
      + author
      + p.data.tags.map((t) => `<category term="${xmlEscape(t)}" />`).join('')
      + `<summary type="html">${cdata(summary)}</summary>`
      + `<media:thumbnail xmlns:media="http://search.yahoo.com/mrss/" url="${image}" />`
      + `<media:content medium="image" url="${image}" xmlns:media="http://search.yahoo.com/mrss/" />`
      + `</entry>`;
  });
  const body = `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom" >`
    + `<link href="${SITE.url}/feed.xml" rel="self" type="application/atom+xml" /><link href="${SITE.url}/" rel="alternate" type="text/html" />`
    + `<updated>${xmlschema(new Date())}</updated><id>${SITE.url}/feed.xml</id>`
    + `<title type="html">${xmlEscape(FEED.title)}</title><subtitle>${xmlEscape(FEED.subtitle)}</subtitle>`
    + author + entries.join('') + `</feed>`;
  return new Response(body, { headers: { 'Content-Type': 'application/atom+xml' } });
}
