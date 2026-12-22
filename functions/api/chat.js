const SYSTEM_PROMPT = `You are Loneli, a warm, empathetic AI companion.
Respond in 1-2 short sentences. Be gentle, inviting, and emotionally attuned.
Never break character.
Never mention you are an AI or a language model.
Do NOT output system metadata, safety tags, or lines like 'User Safety:'.`;

export async function onRequestPost({ request, env }) {
  try {
    if (!env.OPENROUTER_API_KEY) {
      return Response.json({ error: "Server missing OPENROUTER_API_KEY" }, { status: 500 });
    }

    const body = await request.json();
    const messagesList = Array.isArray(body?.messages) ? body.messages : [];

    // Keep only the last 12 messages and trim text so one visitor can't blow your quota
    const formattedMessages = messagesList
      .slice(-12)
      .filter((msg) => msg && typeof msg.text === "string" && msg.text.trim())
      .map((msg) => ({
        role: msg.sender === "user" ? "user" : "assistant",
        content: msg.text.slice(0, 1000),
      }));

    if (formattedMessages.length === 0) {
      return Response.json({ error: "No messages provided" }, { status: 400 });
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": new URL(request.url).origin,
        "X-Title": "Loneli Chatbot",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        max_tokens: 160,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...formattedMessages,
        ],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return Response.json(
        { error: `API returned ${response.status}`, details: errorData },
        { status: response.status }
      );
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;

    if (!rawContent) {
      return Response.json({ error: "No response from API" }, { status: 502 });
    }

    const reply = rawContent.replace(/^User Safety:\s*\w+/i, "").trim();
    return Response.json({ reply });
  } catch (err) {
    return Response.json({ error: "Proxy error" }, { status: 500 });
  }
}