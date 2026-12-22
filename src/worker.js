const SYSTEM_PROMPT = `You are Loneli, a warm, empathetic AI companion.
Respond in 1-2 short sentences. Be gentle, inviting, and emotionally attuned.
Never break character.
Never mention you are an AI or a language model.
Do NOT output system metadata, safety tags, or lines like 'User Safety:'.`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      if (!env.OPENROUTER_API_KEY) {
        return Response.json({ error: "Missing OPENROUTER_API_KEY" }, { status: 500 });
      }

      const body = await request.json();
      const messagesList = Array.isArray(body?.messages) ? body.messages : [];
      const formattedMessages = messagesList
        .slice(-12)
        .filter((msg) => msg && typeof msg.text === "string" && msg.text.trim())
        .map((msg) => ({
          role: msg.sender === "user" ? "user" : "assistant",
          content: msg.text.slice(0, 1000),
        }));

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          "HTTP-Referer": url.origin,
          "X-Title": "Loneli Chatbot",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          max_tokens: 160,
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...formattedMessages],
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return Response.json({ error: `API returned ${response.status}`, details: data }, { status: response.status });
      }

      const rawContent = data?.choices?.[0]?.message?.content;
      if (!rawContent) {
        return Response.json({ error: "No response from API" }, { status: 502 });
      }

      return Response.json({ reply: rawContent.replace(/^User Safety:\s*\w+/i, "").trim() });
    }

    // Serve your Vite React app (dist/) for everything else
    return env.ASSETS.fetch(request);
  },
};