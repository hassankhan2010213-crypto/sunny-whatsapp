// WhatsApp webhook — receives incoming messages from WhatsApp Cloud API,
// asks Claude for a warm, friendly reply in whatever language the sender used,
// and sends it back through WhatsApp.
//
// Required environment variables:
//   ANTHROPIC_API_KEY        - your Anthropic API key
//   WHATSAPP_TOKEN           - permanent access token from Meta for Developers
//   WHATSAPP_PHONE_NUMBER_ID - the phone number ID from your WhatsApp Business app
//   WHATSAPP_VERIFY_TOKEN    - a string you make up yourself, used to verify the webhook

export default async function handler(req, res) {
  // Step 1: Meta calls this with GET once, to verify you own the webhook.
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Verification failed');
  }

  // Step 2: Meta calls this with POST every time a message arrives.
  if (req.method === 'POST') {
    try {
      const entry = req.body?.entry?.[0];
      const change = entry?.changes?.[0];
      const message = change?.value?.messages?.[0];

      // Not every webhook payload is a new text message (e.g. delivery
      // receipts, status updates) — just acknowledge and skip those.
      if (!message || message.type !== 'text') {
        return res.status(200).send('OK');
      }

      const from = message.from; // sender's WhatsApp number
      const text = message.text.body;

      const reply = await getFriendlyReply(text);
      await sendWhatsAppMessage(from, reply);

      return res.status(200).send('OK');
    } catch (err) {
      console.error('Webhook error:', err);
      // Still return 200 so WhatsApp doesn't retry-storm you.
      return res.status(200).send('OK');
    }
  }

  return res.status(405).send('Method not allowed');
}

async function getFriendlyReply(userText) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      system: "You are replying to WhatsApp messages on someone's behalf, in a warm, friendly, natural way — like a kind, easygoing friend texting back. ALWAYS reply in the same language the person wrote in, whatever it is. Keep replies fairly short and conversational, the way real WhatsApp messages are — not long essays. Don't mention that you're an AI unless directly asked.",
      messages: [{ role: 'user', content: userText }]
    })
  });

  const data = await response.json();
  const textBlock = (data.content || []).find(b => b.type === 'text');
  return textBlock?.text?.trim() || "Hey! Got your message 🙂";
}

async function sendWhatsAppMessage(to, body) {
  const url = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('WhatsApp send error:', response.status, errText);
  }
}
