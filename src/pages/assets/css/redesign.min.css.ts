import { readFileSync } from 'node:fs';
import { transform } from 'lightningcss';
import { REPO_ROOT } from '../../../lib/site';

// Keep the published stylesheet URL available alongside the compact build.
export function GET() {
  const filename = 'redesign.css';
  const code = readFileSync(`${REPO_ROOT}/public/assets/css/${filename}`);
  const css = transform({ filename, code, minify: true }).code;
  return new Response(css.toString(), { headers: { 'Content-Type': 'text/css' } });
}
