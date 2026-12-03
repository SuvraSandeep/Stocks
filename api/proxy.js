module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const target = String(req.query?.url || '');
  if (!target.startsWith('https://query1.finance.yahoo.com/')) {
    return res.status(400).json({ error: 'Only Yahoo Finance endpoints are allowed' });
  }

  try {
    const upstream = await fetch(target, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const text = await upstream.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({ error: 'Upstream fetch failed' });
  }
};
