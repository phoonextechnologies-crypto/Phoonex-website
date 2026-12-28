// Edge Function to create a WhatsApp order link
// No external URL imports are used; we rely on Deno's built‑in APIs.

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || 'https://example.com';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Deno provides a global `serve` function (since Deno 1.28). No need for an external import.
Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // Basic validation of incoming fields
    const product_id = typeof body.product_id === 'string' ? body.product_id.trim() : '';
    const quantity = Number.isInteger(body.quantity) && body.quantity > 0 ? body.quantity : 1;
    const size = typeof body.size === 'string' ? body.size.trim().slice(0, 20) : undefined;
    const color = typeof body.color === 'string' ? body.color.trim().slice(0, 30) : undefined;

    if (!product_id || product_id.length > 100) {
      return new Response(
        JSON.stringify({ error: 'Valid product_id is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    // Retrieve product information directly via Supabase REST API.
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const productResponse = await fetch(
      `${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(product_id)}&select=*`,
      {
        method: 'GET',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: 'application/json',
        },
      },
    );

    if (!productResponse.ok) {
      return new Response(
        JSON.stringify({ error: 'Product not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const products = await productResponse.json();
    const product = Array.isArray(products) ? products[0] : null;
    if (!product) {
      return new Response(
        JSON.stringify({ error: 'Product not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    // Build WhatsApp message and URL.
    const phoneNumber = Deno.env.get('WHATSAPP_PHONE_NUMBER') || '1234567890';
    const message = `Hello, I would like to order:\n\n*${product.name}*\nPrice: ₹${product.price}\nQuantity: ${quantity}${size ? '\nSize: ' + size : ''}${color ? '\nColor: ' + color : ''}\n\nPlease confirm availability.`;
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

    return new Response(
      JSON.stringify({ whatsapp_url: whatsappUrl }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: 'Internal Server Error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});