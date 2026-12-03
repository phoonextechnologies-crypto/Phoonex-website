
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          };

          function response(data: unknown, status = 200) {
            return new Response(JSON.stringify(data), {
                status,
                    headers: {
                          ...corsHeaders,
                                "Content-Type": "application/json",
                                    },
                                      });
                                      }

                                      async function hashIP(ip: string): Promise<string> {
                                        const data = new TextEncoder().encode(ip);
                                          const hash = await crypto.subtle.digest("SHA-256", data);

                                            return Array.from(new Uint8Array(hash))
                                                .map((b) => b.toString(16).padStart(2, "0"))
                                                    .join("");
                                                    }

                                                    Deno.serve(async (req) => {
                                                      if (req.method === "OPTIONS") {
                                                          return new Response("ok", { headers: corsHeaders });
                                                            }

                                                              if (req.method !== "POST") {
                                                                  return response({ error: "Method not allowed" }, 405);
                                                                    }

                                                                      try {
                                                                          const supabaseUrl = Deno.env.get("SUPABASE_URL");
                                                                              const secretKeys = JSON.parse(
                                                                                 Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"
                                                                              );

                                                                              const serviceKey = secretKeys.default;

                                                                                  if (!supabaseUrl || !serviceKey) {
                                                                                        return response({ error: "Server configuration missing" }, 500);
                                                                                            }

                                                                                                const supabase = createClient(supabaseUrl, serviceKey);

                                                                                                    const body = await req.json();

                                                                                                        const name = String(body.name || "").trim();
                                                                                                            const email = String(body.email || "").trim().toLowerCase();
                                                                                                                const phone = String(body.phone || "").trim();
                                                                                                                    const subject = String(body.subject || "Website Enquiry").trim();
                                                                                                                        const message = String(body.message || "").trim();

                                                                                                                            if (!name || name.length > 100) {
                                                                                                                                  return response({ error: "Enter a valid name." }, 400);
                                                                                                                                      }

                                                                                                                                          if (
                                                                                                                                                email.length > 254 ||
                                                                                                                                                      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
                                                                                                                                                          ) {
                                                                                                                                                                return response({ error: "Enter a valid email." }, 400);
                                                                                                                                                                    }

                                                                                                                                                                        if (phone.length > 25) {
                                                                                                                                                                              return response({ error: "Invalid phone number." }, 400);
                                                                                                                                                                                  }

                                                                                                                                                                                      if (!message || message.length > 3000) {
                                                                                                                                                                                            return response({ error: "Enter a valid message." }, 400);
                                                                                                                                                                                                }

                                                                                                                                                                                                    if (subject.length > 150) {
                                                                                                                                                                                                          return response({ error: "Invalid subject." }, 400);
                                                                                                                                                                                                              }

                                                                                                                                                                                                                  const forwardedIP = req.headers.get("x-forwarded-for");
                                                                                                                                                                                                                      const cloudflareIP = req.headers.get("cf-connecting-ip");
                                                                                                                                                                                                                          const ip = cloudflareIP || forwardedIP?.split(",")[0].trim();

                                                                                                                                                                                                                              if (!ip) {
                                                                                                                                                                                                                                    return response({ error: "Unable to verify request source." }, 400);
                                                                                                                                                                                                                                        }

                                                                                                                                                                                                                                            const ipHash = await hashIP(ip);

                                                                                                                                                                                                                                                const { data: allowed, error: limitError } = await supabase.rpc(
                                                                                                                                                                                                                                                      "check_enquiry_rate_limit",
                                                                                                                                                                                                                                                            {
                                                                                                                                                                                                                                                                    p_ip_hash: ipHash,
                                                                                                                                                                                                                                                                            p_max_requests: 5,
                                                                                                                                                                                                                                                                                  }
                                                                                                                                                                                                                                                                                      );

                                                                                                                                                                                                                                                                                          if (limitError) {
                                                                                                                                                                                                                                                                                                console.error("Rate limit error:", limitError);
                                                                                                                                                                                                                                                                                                      return response({ error: "Could not verify enquiry limit." }, 500);
                                                                                                                                                                                                                                                                                                          }

                                                                                                                                                                                                                                                                                                              if (allowed !== true) {
                                                                                                                                                                                                                                                                                                                    return response(
                                                                                                                                                                                                                                                                                                                            { error: "Too many enquiries. Please try again later." },
                                                                                                                                                                                                                                                                                                                                    429
                                                                                                                                                                                                                                                                                                                                          );
                                                                                                                                                                                                                                                                                                                                              }

                                                                                                                                                                                                                                                                                                                                                  const { error: insertError } = await supabase
                                                                                                                                                                                                                                                                                                                                                        .from("enquiries")
                                                                                                                                                                                                                                                                                                                                                              .insert([{
                                                                                                                                                                                                                                                                                                                                                                      name,
                                                                                                                                                                                                                                                                                                                                                                              email,
                                                                                                                                                                                                                                                                                                                                                                                      phone: phone || null,
                                                                                                                                                                                                                                                                                                                                                                                              subject: subject || null,
                                                                                                                                                                                                                                                                                                                                                                                                      message,
                                                                                                                                                                                                                                                                                                                                                                                                              status: "new",
                                                                                                                                                                                                                                                                                                                                                                                                                    }]);

                                                                                                                                                                                                                                                                                                                                                                                                                        if (insertError) {
                                                                                                                                                                                                                                                                                                                                                                                                                              console.error("Enquiry insert error:", insertError);
                                                                                                                                                                                                                                                                                                                                                                                                                                    return response({ error: "Could not submit enquiry." }, 500);
                                                                                                                                                                                                                                                                                                                                                                                                                                        }

                                                                                                                                                                                                                                                                                                                                                                                                                                            return response({
                                                                                                                                                                                                                                                                                                                                                                                                                                                  success: true,
                                                                                                                                                                                                                                                                                                                                                                                                                                                        message: "Your enquiry has been submitted successfully.",
                                                                                                                                                                                                                                                                                                                                                                                                                                                            });

                                                                                                                                                                                                                                                                                                                                                                                                                                                              } catch (error) {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                  console.error("Function error:", error);
                                                                                                                                                                                                                                                                                                                                                                                                                                                                      return response({ error: "Invalid request." }, 400);
                                                                                                                                                                                                                                                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                        });
                                                                                                                                                                                                                                                                                                                                                                                                                                                                        
