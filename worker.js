export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);

    if (reqUrl.pathname === '/api/proxy') {
      const target = reqUrl.searchParams.get('url') || '';
      if (!target.startsWith('https://query1.finance.yahoo.com/')) {
        return new Response(JSON.stringify({ error: 'Only Yahoo Finance endpoints are allowed' }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }

      try {
        const upstream = await fetch(target, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          cf: { cacheTtl: 10, cacheEverything: true }
        });
        const body = await upstream.text();
        return new Response(body, {
          status: upstream.status,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'public, max-age=10'
          }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: 'Upstream fetch failed' }), {
          status: 502,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
