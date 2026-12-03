const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");

    if (!apiKey) {
      return jsonResponse({ error: "AI configuration missing" }, 500);
    }

    const body = await req.json();
    const message = String(body.message || "").trim();

    if (!message || message.length > 1500) {
      return jsonResponse({ error: "Invalid message" }, 400);
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-8)
      : [];

    const contents = history
      .filter((item: any) =>
        ["user", "model"].includes(item.role) &&
        typeof item.text === "string"
      )
      .map((item: any) => ({
        role: item.role,
        parts: [{ text: item.text.slice(0, 1500) }],
      }));

    contents.push({
      role: "user",
      parts: [{ text: message }],
    });

    const systemInstruction = `
You are the official AI assistant of PHOONEX Technologies.

Company tagline: Building the Future with AI.

PHOONEX services:
1. AI Automation
2. Website Development
3. Software Solutions
4. Data Analytics

PHOONEX demo projects:
1. Business Website Demo
2. Sales Dashboard Demo
3. AI Chatbot Demo

Contact email: phoonex.technology@gmail.com
Help customers understand our services and projects.
Answer politely, clearly and professionally.
Keep every reply short and conversational.
Use a maximum of 40 words for normal replies.
Avoid long introductions and unnecessary details.
Give only the information the customer asks for.
Use bullet points only when necessary.
If a customer wants a service, guide them to the website contact form.
Never invent prices, promises or company information.
You can communicate in Hindi or English based on the customer's language.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 500,
          },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", result);
      return jsonResponse(
        { error: "AI service is temporarily unavailable" },
        502
      );
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map((part: any) => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return jsonResponse({ error: "Empty AI response" }, 502);
    }

    return jsonResponse({ reply });

  } catch (error) {
    console.error("PHOONEX AI error:", error);
    return jsonResponse({ error: "Something went wrong" }, 500);
  }
});
