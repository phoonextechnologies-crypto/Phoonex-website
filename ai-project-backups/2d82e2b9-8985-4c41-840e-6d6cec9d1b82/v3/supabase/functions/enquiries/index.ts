import { createClient } from "@supabase/supabase-js";

const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") || "https://example.com";

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
};

// Simple in-memory rate limiting map for basic bot/abuse mitigation
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  
  if (record.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  
  record.count++;
  return true;
}

// Basic email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method === "GET") {
    return new Response(
      JSON.stringify({ status: "healthy", service: "phoonex-integration-test" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  }

  if (req.method === "POST") {
    const clientIp = req.headers.get("x-forwarded-for") || "unknown";
    if (!checkRateLimit(clientIp)) {
      return new Response(
        JSON.stringify({ error: "Too many requests, please try again later." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 429 }
      );
    }

    try {
      const body = await req.json();
      const { name, email, message, website } = body;

      // Honeypot check for bot abuse mitigation
      if (website) {
        return new Response(
          JSON.stringify({ success: true, data: [] }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 201 }
        );
      }

      if (!name || typeof name !== "string" || name.trim() === "" ||
          !email || typeof email !== "string" || !EMAIL_REGEX.test(email) ||
          !message || typeof message !== "string" || message.trim() === "") {
        return new Response(
          JSON.stringify({ error: "Invalid or missing required fields: name, valid email, message" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
        );
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

      if (!supabaseUrl || !supabaseAnonKey) {
        return new Response(
          JSON.stringify({ error: "Server configuration error" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
        );
      }

      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from("enquiries")
        .insert([
          {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            message: message.trim(),
          },
        ])
        .select();

      if (error) {
        return new Response(
          JSON.stringify({ error: error.message }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
        );
      }

      return new Response(
        JSON.stringify({ success: true, data }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 201 }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ error: "Invalid JSON payload" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }
  }

  return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
});