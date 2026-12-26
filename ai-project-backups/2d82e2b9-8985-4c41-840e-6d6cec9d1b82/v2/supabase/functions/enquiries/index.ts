import { serve } from "@std/http/server";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://example.com';
const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Credentials': 'true',
};

type RateLimiter = Map<string, { count: number; reset: number }>;
const rateLimiter: RateLimiter = new Map();
const RATE_LIMIT = 5; // requests per window
const WINDOW_MS = 60_000; // 1 minute window

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = rateLimiter.get(ip);
  if (!record) {
    rateLimiter.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  if (now > record.reset) {
    rateLimiter.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  if (record.count >= RATE_LIMIT) {
    return true;
  }
  record.count += 1;
  return false;
}

// Note: Integrate CAPTCHA verification (e.g., hCaptcha, reCAPTCHA) by validating a token
// sent in the request body before processing the enquiry.

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ status: 'error', message: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  if (isRateLimited(ip)) {
    return new Response(
      JSON.stringify({ status: 'error', message: 'Too many requests, please try again later.' }),
      { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  try {
    const authHeader = req.headers.get('Authorization');
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      authHeader ? { global: { headers: { Authorization: authHeader } } } : undefined,
    );

    const body = await req.json().catch(() => ({}));
    const { name, email, service, message, captchaToken } = body;

    // Basic CAPTCHA verification placeholder
    if (!captchaToken) {
      return new Response(
        JSON.stringify({ status: 'error', message: 'CAPTCHA verification required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    // TODO: Verify captchaToken with chosen provider here.

    if (
      !name || typeof name !== 'string' || name.trim().length === 0 || name.length > 100 ||
      !email || typeof email !== 'string' || email.length > 255 ||
      !message || typeof message !== 'string' || message.trim().length === 0 || message.length > 2000
    ) {
      return new Response(
        JSON.stringify({ status: 'error', message: 'Missing or invalid required fields, or exceeding length limits' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const emailRegex = /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/;
    if (!emailRegex.test(email)) {
      return new Response(
        JSON.stringify({ status: 'error', message: 'Invalid email address format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const insertPayload = {
      name: name.trim(),
      email: email.trim(),
      service: service ? String(service).trim().substring(0, 100) : null,
      message: message.trim(),
    };

    const { data, error } = await supabaseClient
      .from('enquiries')
      .insert([insertPayload])
      .select()
      .single();

    if (error) throw error;

    return new Response(
      JSON.stringify({ status: 'success', data }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('Enquiry handler error:', err);
    return new Response(
      JSON.stringify({ status: 'error', message: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});