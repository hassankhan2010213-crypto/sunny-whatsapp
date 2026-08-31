# Sunny for WhatsApp

Auto-replies to your WhatsApp messages, in a warm and friendly tone, in whatever language the person wrote in.

## How it works

WhatsApp itself doesn't let random apps "log into" your personal WhatsApp app the way, say, a browser extension might. To send/receive messages programmatically, you go through **WhatsApp's official Business Platform (Cloud API)**, run by Meta. This is the legitimate, supported way to do it — it works with a dedicated WhatsApp Business number (this can be a new number, or your existing number moved into WhatsApp Business).

Flow: someone messages your WhatsApp number → Meta sends that message to your webhook (`api/whatsapp-webhook.js`) → the webhook asks Claude for a friendly reply in the same language → sends it back to the person via WhatsApp.

## Setup steps

1. **Create a Meta for Developers account**
   Go to [developers.facebook.com](https://developers.facebook.com), sign up / log in.

2. **Create an app → add the WhatsApp product**
   In the dashboard: "Create App" → choose "Business" type → add the **WhatsApp** product to it.

3. **Get your test credentials**
   Meta gives you a free test phone number to start. From the WhatsApp → API Setup page, note down:
   - **Temporary access token** (you'll later generate a permanent one)
   - **Phone number ID**

4. **Generate a permanent access token**
   Temporary tokens expire in 24 hours. Under **System Users** (Business Settings), create a system user, assign it to your app with `whatsapp_business_messaging` permission, and generate a permanent token.

5. **Deploy this project to Vercel**
   - Upload this folder (`api/`, `package.json`) to a GitHub repo
   - Import it in [vercel.com](https://vercel.com) → Add New Project
   - In **Environment Variables**, add:
     - `ANTHROPIC_API_KEY` — your Anthropic API key from console.anthropic.com
     - `WHATSAPP_TOKEN` — the permanent access token from step 4
     - `WHATSAPP_PHONE_NUMBER_ID` — from step 3
     - `WHATSAPP_VERIFY_TOKEN` — make up any random string yourself, e.g. `sunny-verify-123`
   - Deploy. You'll get a URL like `https://sunny-whatsapp.vercel.app`

6. **Connect the webhook in Meta**
   In your app's WhatsApp → Configuration page:
   - Callback URL: `https://sunny-whatsapp.vercel.app/api/whatsapp-webhook`
   - Verify token: the same string you set as `WHATSAPP_VERIFY_TOKEN`
   - Click "Verify and Save"
   - Subscribe to the **messages** webhook field

7. **Test it**
   Send a WhatsApp message to your test number from your phone. You should get a friendly reply back within a few seconds, in whatever language you wrote in.

## Moving to your real number

The test number only works with up to 5 pre-approved phone numbers. To use your actual personal WhatsApp number and reply to anyone, you'll need to complete **Business Verification** with Meta (submitting business details) and add your real number in the WhatsApp settings. This takes a bit longer (Meta review) but is a standard process documented in their dashboard.

## Costs

- Anthropic API: pay-as-you-go, billed per message (cents per conversation for normal volume)
- WhatsApp Cloud API: free for the first 1,000 conversations/month, then a small per-conversation fee — see Meta's current pricing in the dashboard

## Customizing

- **Tone/personality**: edit the `system` prompt in `api/whatsapp-webhook.js`
- **Only reply to certain people, or add working hours, or skip replying to groups**: happy to add this — just ask
- **Give it memory of past messages**: right now each message is answered independently with no memory of earlier ones. Adding real conversation memory needs a small database (like Upstash Redis) — let me know if you want that built in too
