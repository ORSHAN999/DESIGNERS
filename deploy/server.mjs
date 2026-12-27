// Serves the site's files from inside the Cloudflare Worker "duebelle".
// deploy.sh generates files.mjs, which lists every file with its type and hash.
import files from './files.mjs';

const reply = (file, request, status = 200) => {
  const headers = {
    'content-type': file.type,
    'cache-control': 'public, max-age=0, must-revalidate',
    etag: file.etag,
    'x-content-type-options': 'nosniff',
  };
  const known = (request.headers.get('if-none-match') || '').replaceAll('W/', '').split(/\s*,\s*/);
  if (status === 200 && known.includes(file.etag)) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : file.body, { status, headers });
};

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    const url = new URL(request.url);
    const path = url.pathname;
    const go = (to) => new Response(null, { status: 307, headers: { location: to + url.search } });
    if (path === '/') return reply(files['/index.html'], request);
    if (path === '/index.html' || path === '/index') return go('/');
    // Pages live at /privacy; /privacy.html goes there, as before.
    if (path.endsWith('.html') && Object.hasOwn(files, path)) return go(path.slice(0, -5));
    if (Object.hasOwn(files, path)) return reply(files[path], request);
    if (Object.hasOwn(files, `${path}.html`)) return reply(files[`${path}.html`], request);
    return new Response('Page not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
