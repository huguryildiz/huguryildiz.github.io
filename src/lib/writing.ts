// Cover thumbnails and topic groups shared by the Writing index and the home page
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './site';

// Small static WebP covers made by scripts/make_writing_thumbs.sh; the full image is the fallback
export function cover(image: string) {
  // Thumbnail name: the cover's file name without its extension
  const name = path.basename(image).replace(/\.[^.]+$/, '');
  const url = (w: number) => `/assets/images/writing/thumbs/${name}-${w}.webp`;
  // Use the thumbnails only when both widths exist on disk
  const ok = [264, 720].every((w) => fs.existsSync(path.join(REPO_ROOT, 'public', url(w))));
  return ok ? { src: url(264), srcset: `${url(264)} 264w, ${url(720)} 720w` } : { src: image, srcset: undefined };
}

// Topic groups: the filter buttons and the color of each tag
export const topics = [
  { id: 'ai', label: 'Artificial Intelligence', pattern: /^(AI\b|Artificial Intelligence|LLM|Large Language Models|Machine Learning|RAG|Agentic|Multi-Agent|Context Engineering|Responsible AI)/ },
  { id: 'math', label: 'Mathematics', pattern: /Mathematic|Riemann|Formal Verification|Lean|Operations Research|Optimization|Programming|Computational Complexity|Information Theory/ },
  { id: 'engineering', label: 'Engineering', pattern: /Engineering|Networks?|Communication|Internet of Things|Acoustics|Fluid Mechanics|Computational Physics|Information Theory|GPU Optimization|Automation/ },
  { id: 'academic', label: 'Academic Life', pattern: /Academic|Publishing|Research Integrity|Peer Review|Editorial Service|Education|Research Workflow|Scientific Writing|Reproducible Research|Research Assessment|Literature Review|Open Science|Authorship/ },
];
