// Home 3D relay — a Cloudflare Worker that lets the Home 3D page call OpenAI from the browser.
// OpenAI's API sends no CORS headers, so a static page can't call it directly.
// The relay forwards the API key the page sends; it stores nothing.
//
// Deploy it free (about 2 minutes, easiest on a computer):
//   1. Log in or sign up at dash.cloudflare.com.
//   2. Workers & Pages > Create > Start with Hello World > name it home3d-relay > Deploy.
//   3. Edit code > replace everything with this file > Deploy.
//   4. Copy its URL (https://home3d-relay.<your-subdomain>.workers.dev) into Home 3D > Photo > Setup.

const ALLOW = ['https://greathahn.github.io'];                 // pages allowed to use this relay
const OPENAI = ['/v1/images/edits', '/v1/images/generations', '/v1/responses'];
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOW.includes(origin) ? origin : ALLOW[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const reply = (body, status, type) => new Response(body, { status, headers: { ...cors, 'Content-Type': type || 'text/plain; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!ALLOW.includes(origin)) return reply('Origin not allowed', 403);

    const url = new URL(req.url);
    let upstream;
    try {
      if (req.method === 'POST' && OPENAI.includes(url.pathname)) {          // OpenAI calls, with the page's own key
        upstream = await fetch('https://api.openai.com' + url.pathname, {
          method: 'POST',
          headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' },
          body: await req.arrayBuffer(),
        });
      } else if (req.method === 'GET' && url.pathname === '/page') {         // product pages and photos
        const target = url.searchParams.get('url') || '';
        if (!/^https:\/\/[^\s]+$/i.test(target)) return reply('Bad url', 400);
        upstream = await fetch(target, { headers: { 'User-Agent': UA, Accept: '*/*' }, redirect: 'follow' });
      } else {
        return reply('Not found', 404);
      }
    } catch (e) {
      return reply('Upstream error: ' + (e && e.message ? e.message : 'fetch failed'), 502);
    }
    return reply(upstream.body, upstream.status, upstream.headers.get('Content-Type') || 'application/octet-stream');
  },
};
