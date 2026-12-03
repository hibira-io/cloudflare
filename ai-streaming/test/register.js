import { register } from 'node:module';

register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') return { url: ${JSON.stringify(new URL('./stub-cloudflare.js', import.meta.url).href)}, shortCircuit: true };
  return next(specifier, context);
}`));
