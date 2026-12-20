import { comeback } from './trail-review.js';

self.onmessage = ({data:{course,run,limit}}) => {
  const found = comeback(course,run,limit);
  // Keep the continuation, especially all subsequent draws, out of the UI.
  self.postMessage(found?.index ?? null);
};
