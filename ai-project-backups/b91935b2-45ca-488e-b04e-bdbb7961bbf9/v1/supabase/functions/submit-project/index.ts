import { createClient } from '@supabase/supabase-js';

// ----- CORS Configuration -----
// Expected format for ALLOWED_ORIGINS: "https://example.com,https://app.example.com"
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function getCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else {
    // Fallback to a safe default (no CORS) – the request will be rejected later if origin is not allowed.
    headers['Access-Control-Allow-Origin'] = 'null';
  }
  return headers;
}

// ----- Simple In‑Memory Rate Limiting (per IP, 1 request per 5 seconds) -----
const RATE_LIMIT_WINDOW_MS = 5_000;
const ipRequestMap = new Map<string, number>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const last = ipRequestMap.get(ip) ?? 0;
  if (now - last < RATE_LIMIT_WINDOW_MS) {
    return true;
  }
  ipRequestMap.set(ip, now);
  return false;
}

// Use Deno's built‑in serve function (no external URL import required)
Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Pre‑flight handling
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: { ...corsHeaders, 'Access-Control-Allow-Methods': 'POST,OPTIONS' },
    });
  }

  // Enforce allowed origin early
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Rate limiting based on client IP
  const clientIp =
    req.headers.get('x-forwarded-for') ??
    req.headers.get('cf-connecting-ip') ??
    'unknown';
  if (isRateLimited(clientIp)) {
    return new Response(JSON.stringify({ error: 'Too many requests, please slow down.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const payload = await req.json();
    const { customer_name, email, mobile, project_summary, confirmed_at } = payload;

    // ----- Input Validation -----
    if (!customer_name || typeof customer_name !== 'string' || customer_name.trim() === '') {
      return new Response(JSON.stringify({ error: 'Missing or invalid customer_name' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!email || typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Missing or invalid email' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!project_summary || typeof project_summary !== 'string' || project_summary.trim() === '') {
      return new Response(JSON.stringify({ error: 'Missing or invalid project_summary' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    // Optional: add phone number format validation if needed

    // ----- Supabase Client (service role – server‑side only) -----
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Insert only whitelisted fields
    const { data, error } = await supabaseClient
      .from('projects')
      .insert([
        {
          customer_name: customer_name.trim(),
          email: email.trim(),
          mobile: mobile ? String(mobile).trim() : null,
          project_summary: project_summary.trim(),
          confirmed_at: confirmed_at || new Date().toISOString(),
          status: 'pending_review',
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return new Response(
      JSON.stringify({
        status: 'success',
        project_id: data.id,
        message: 'Project submitted successfully.',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});