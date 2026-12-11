// Content collections: the Writing posts, read in place from the Jekyll _posts folder
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const writing = defineCollection({
  // Same files Jekyll publishes; the slug drops the YYYY-MM-DD- prefix like permalink /writing/:title/
  loader: glob({
    pattern: '*.md',
    base: '../_posts',
    // A front matter slug overrides the file name, as in Jekyll
    generateId: ({ entry, data }) =>
      (typeof data.slug === 'string' && data.slug) || entry.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, ''),
  }),
  // Every post must carry these fields; a missing one fails the build
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    excerpt: z.string(),
    // Same fallback as the posts default in _config.yml: card cover and og:image
    image: z.string().default('/assets/images/og-default.jpg'),
    tags: z.array(z.string()).default([]),
    linkedin: z.string().url().optional(),
    last_modified_at: z.coerce.date().optional(),
    slug: z.string().optional(),
    // published: false keeps a post out of the site, as in Jekyll
    published: z.boolean().default(true),
  }),
});

// Posts Jekyll would build: published and not dated in the future (Jekyll's future: false)
export function isLive(post: { data: { published: boolean; date: Date } }): boolean {
  return post.data.published && post.data.date.getTime() <= Date.now();
}

export const collections = { writing };
