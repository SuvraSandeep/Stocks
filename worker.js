const fbRateMap = new Map();

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    }
  });
}

function checkRateLimit(ip, limit = 5, windowMs = 60000) {
  const now = Date.now();
  const hits = (fbRateMap.get(ip) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  fbRateMap.set(ip, hits);
  if (fbRateMap.size > 500) {
    for (const [k, v] of fbRateMap) {
      if (!v.some(t => now - t < windowMs)) fbRateMap.delete(k);
    }
  }
  return true;
}

async function sbRest(env, path, opts = {}) {
  const base = (env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_KEY || '';
  if (!base || !key) throw new Error('Supabase Worker secrets not configured');
  const headers = {
    apikey: key,
    ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    'Content-Type': 'application/json',
    ...(opts.headers || {})
  };
  return fetch(`${base}${path}`, { ...opts, headers, signal: AbortSignal.timeout(8000) });
}

async function requireAdmin(request, env) {
  const base = (env.SUPABASE_URL || '').replace(/\/+$/, '');
  const anonOrSvc = env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_KEY || '';
  const adminEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!base || !anonOrSvc || !env.SUPABASE_SERVICE_KEY || !adminEmail) {
    return { error: jsonResp({ error: 'Admin secrets (SUPABASE_URL, SUPABASE_SERVICE_KEY, ADMIN_EMAIL) not configured in Worker.' }, 503) };
  }
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return { error: jsonResp({ error: 'Missing Authorization Bearer token' }, 401) };

  const uRes = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: anonOrSvc, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!uRes.ok) return { error: jsonResp({ error: 'Invalid or expired session token' }, 401) };
  const user = await uRes.json();
  if (!user?.email || user.email.toLowerCase() !== adminEmail) {
    return { error: jsonResp({ error: 'Forbidden: admin access only' }, 403) };
  }
  return { user, adminEmail };
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);

    if (request.method === 'OPTIONS' && reqUrl.pathname.startsWith('/api/')) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
      });
    }

    if (reqUrl.pathname === '/api/proxy') {
      const target = reqUrl.searchParams.get('url') || '';
      let parsed;
      try {
        parsed = new URL(target);
      } catch {
        return jsonResp({ error: 'Invalid URL' }, 400);
      }
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'query1.finance.yahoo.com') {
        return jsonResp({ error: 'Only Yahoo Finance endpoints are allowed' }, 400);
      }
      try {
        const upstream = await fetch(parsed.toString(), {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(8000),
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
      } catch {
        return jsonResp({ error: 'Upstream fetch failed' }, 502);
      }
    }

    if (reqUrl.pathname === '/api/feedback' && request.method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      if (!checkRateLimit(ip, 5, 60000)) {
        return jsonResp({ error: 'Slow down! Max 5 feedback messages per minute.' }, 429);
      }
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) {
        return jsonResp({ error: 'Feedback storage not configured yet.' }, 503);
      }
      const auth = request.headers.get('Authorization') || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      if (!token) {
        return jsonResp({ error: 'Please sign in first to send feedback.' }, 401);
      }
      const sbBase = env.SUPABASE_URL.replace(/\/+$/, '');
      const uRes = await fetch(`${sbBase}/auth/v1/user`, {
        headers: { apikey: env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000)
      });
      if (!uRes.ok) {
        return jsonResp({ error: 'Session expired — please sign in again to send feedback.' }, 401);
      }
      const verifiedUser = await uRes.json();
      if (!verifiedUser?.id) {
        return jsonResp({ error: 'Please sign in first to send feedback.' }, 401);
      }

      let body;
      try { body = await request.json(); } catch { return jsonResp({ error: 'Invalid JSON' }, 400); }
      const message = String(body.message || '').trim();
      if (message.length < 3 || message.length > 1500) {
        return jsonResp({ error: 'Feedback must be between 3 and 1,500 characters.' }, 400);
      }
      const allowedCats = ['Bug', 'Wrong Broker Fee', 'Feature Idea', 'Just Saying Hi', 'General'];
      const category = allowedCats.includes(body.category) ? body.category : 'General';
      const mood = ['😄', '🤔', '😤', '🔥'].includes(body.mood) ? body.mood : '😄';
      const userEmail = verifiedUser.email ? String(verifiedUser.email).slice(0, 120) : null;
      const userId = /^[0-9a-f-]{36}$/i.test(verifiedUser.id) ? verifiedUser.id : null;

      try {
        const res = await sbRest(env, '/rest/v1/user_feedback', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ user_id: userId, user_email: userEmail, category, mood, message, status: 'OPEN' })
        });
        if (!res.ok) {
          console.error('Feedback insert failed:', res.status, await res.text().catch(() => ''));
          return jsonResp({ error: 'Could not send feedback right now — please try again shortly.' }, 502);
        }
        return jsonResp({ ok: true });
      } catch (err) {
        return jsonResp({ error: err.message || 'Feedback error' }, 500);
      }
    }

    if (reqUrl.pathname.startsWith('/api/admin/')) {
      const gate = await requireAdmin(request, env);
      if (gate.error) return gate.error;
      const { adminEmail } = gate;

      try {
        if (reqUrl.pathname === '/api/admin/overview' && request.method === 'GET') {
          const [uRes, fRes] = await Promise.all([
            sbRest(env, '/rest/v1/user_profiles?select=user_id,email,is_banned,last_active_at,created_at,trades&order=last_active_at.desc&limit=500'),
            sbRest(env, '/rest/v1/user_feedback?select=id,user_email,category,mood,message,status,created_at&order=created_at.desc&limit=200')
          ]);
          const usersRaw = uRes.ok ? await uRes.json() : [];
          const feedbacks = fRes.ok ? await fRes.json() : [];
          const now = Date.now();
          const d7 = 7 * 86400000, d90 = 90 * 86400000;
          const users = usersRaw.map(u => ({
            user_id: u.user_id,
            email: u.email || '(no email)',
            is_banned: !!u.is_banned,
            last_active_at: u.last_active_at,
            created_at: u.created_at,
            trade_count: Array.isArray(u.trades) ? u.trades.length : 0
          }));
          const stats = {
            totalUsers: users.length,
            active7d: users.filter(u => now - Date.parse(u.last_active_at || 0) <= d7).length,
            dormant90d: users.filter(u => now - Date.parse(u.last_active_at || 0) > d90 && u.email.toLowerCase() !== adminEmail).length,
            openFeedbacks: feedbacks.filter(f => f.status === 'OPEN').length
          };
          return jsonResp({ stats, users, feedbacks, adminEmail });
        }

        if (reqUrl.pathname === '/api/admin/ban' && request.method === 'POST') {
          const { userId, ban } = await request.json();
          if (!userId) return jsonResp({ error: 'userId required' }, 400);
          const check = await sbRest(env, `/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(userId)}&select=email`);
          const rows = check.ok ? await check.json() : [];
          if (rows[0]?.email?.toLowerCase() === adminEmail) {
            return jsonResp({ error: 'Self-lockout guard: cannot ban the admin account.' }, 400);
          }
          await sbRest(env, `/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(userId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_banned: !!ban })
          });
          await sbRest(env, `/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
            method: 'PUT',
            body: JSON.stringify({ ban_duration: ban ? '876000h' : 'none' })
          });
          return jsonResp({ ok: true });
        }

        if (reqUrl.pathname === '/api/admin/delete-user' && request.method === 'POST') {
          const { userId } = await request.json();
          if (!userId) return jsonResp({ error: 'userId required' }, 400);
          const check = await sbRest(env, `/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(userId)}&select=email`);
          const rows = check.ok ? await check.json() : [];
          if (rows[0]?.email?.toLowerCase() === adminEmail) {
            return jsonResp({ error: 'Self-lockout guard: cannot delete the admin account.' }, 400);
          }
          const del = await sbRest(env, `/auth/v1/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
          if (!del.ok) return jsonResp({ error: 'Failed to delete user from Auth' }, 502);
          return jsonResp({ ok: true });
        }

        if (reqUrl.pathname === '/api/admin/purge-dormant' && request.method === 'POST') {
          const cutoffIso = new Date(Date.now() - 90 * 86400000).toISOString();
          const res = await sbRest(env, `/rest/v1/user_profiles?last_active_at=lt.${encodeURIComponent(cutoffIso)}&select=user_id,email`);
          const dormant = res.ok ? await res.json() : [];
          let purged = 0;
          for (const u of dormant) {
            if ((u.email || '').toLowerCase() === adminEmail) continue;
            const d = await sbRest(env, `/auth/v1/admin/users/${encodeURIComponent(u.user_id)}`, { method: 'DELETE' });
            if (d.ok) purged++;
          }
          return jsonResp({ ok: true, purged });
        }

        if (reqUrl.pathname === '/api/admin/feedback' && request.method === 'POST') {
          const { id, action } = await request.json();
          if (!id) return jsonResp({ error: 'id required' }, 400);
          if (action === 'delete') {
            await sbRest(env, `/rest/v1/user_feedback?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
          } else {
            const status = action === 'reopen' ? 'OPEN' : 'RESOLVED';
            await sbRest(env, `/rest/v1/user_feedback?id=eq.${encodeURIComponent(id)}`, {
              method: 'PATCH',
              body: JSON.stringify({ status })
            });
          }
          return jsonResp({ ok: true });
        }

        return jsonResp({ error: 'Unknown admin route' }, 404);
      } catch (err) {
        return jsonResp({ error: err.message || 'Admin API error' }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
