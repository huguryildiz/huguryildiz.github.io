// Content collections: the Writing posts, read from src/content/writing
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const writing = defineCollection({
  // The slug drops the YYYY-MM-DD- prefix: src/content/writing/2026-01-06-foo.md is published at /writing/foo/
  loader: glob({
    pattern: '*.md',
    base: './src/content/writing',
    // A front matter slug overrides the file name
    generateId: ({ entry, data }) =>
      (typeof data.slug === 'string' && data.slug) || entry.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, ''),
  }),
  // Every post must carry these fields; a missing one fails the build
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    excerpt: z.string(),
    // Fallback card cover and og:image for a post without its own image
    image: z.string().default('/assets/images/og-default.jpg'),
    tags: z.array(z.string()).default([]),
    linkedin: z.string().url().optional(),
    last_modified_at: z.coerce.date().optional(),
    slug: z.string().optional(),
    // published: false keeps a post out of the site
    published: z.boolean().default(true),
  }),
});

// Posts that are published and not dated in the future
export function isLive(post: { data: { published: boolean; date: Date } }): boolean {
  const time = post.data.date.getTime(), hour = 3600 * 1000;
  // A date without a time is read as midnight UTC, but it means midnight in Istanbul, three hours earlier
  const start = time % (24 * hour) === 0 ? time - 3 * hour : time;
  return post.data.published && start <= Date.now();
}

export const collections = { writing };
