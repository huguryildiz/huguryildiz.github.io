import { optimize } from './wsn-optimize.js';

const loader = '/assets/highs/highs.mjs';
let ready;
self.onmessage = async ({data}) => {
  try {
    ready ??= import(/* @vite-ignore */ loader).then(module =>
      module.default({locateFile: () => '/assets/highs/highs.wasm'}));
    self.postMessage(optimize(await ready, data));
  } catch (error) {
    self.postMessage({error:error.message || 'Unable to load HiGHS.'});
  }
};
