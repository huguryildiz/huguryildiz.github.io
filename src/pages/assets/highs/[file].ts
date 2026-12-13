import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { REPO_ROOT } from '../../../lib/site';

const runtime = createRequire(resolve(REPO_ROOT,'package.json')).resolve('highs/runtime');
const files = {
  'highs.mjs': [resolve(dirname(runtime),'highs.mjs'), 'text/javascript'],
  'highs.wasm': [runtime, 'application/wasm'],
  'LICENSE.txt': [resolve(dirname(runtime),'../LICENSE'), 'text/plain']
};

export function getStaticPaths() {
  return Object.entries(files).map(([file,[path,type]]) => ({params:{file}, props:{path,type}}));
}

export function GET({props}: {props: {path:string, type:string}}) {
  return new Response(new Uint8Array(readFileSync(props.path)), {headers:{'Content-Type':props.type}});
}
