const MAX_BODY_BYTES = 4_000;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function reply(status, message) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, 'This request could not be accepted.');
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded')) return reply(415, 'Invalid form submission.');
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_EMAIL_API_TOKEN || !env.TURNSTILE_SECRET_KEY) {
    console.error('Newsletter subscription is missing required Cloudflare configuration.');
    return reply(503, 'Newsletter sign-ups are temporarily unavailable. Please email info@thetourismlab.com.');
  }
  if (!request.body) return reply(400, 'Please enter your email address.');
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_BODY_BYTES) {
      await reader.cancel();
      return reply(413, 'This submission is too large.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const body = new TextDecoder().decode(bytes);
  const data = new URLSearchParams(body);
  const email = data.get('email')?.trim() || '';
  if (!EMAIL.test(email) || email.length > 254) return reply(400, 'Please enter a valid email address.');
  const token = data.get('cf-turnstile-response');
  if (!token || token.length > 2048) return reply(400, 'Please complete the security check.');

  try {
    const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
    });
    if (!verification.ok) return reply(502, 'The security check is unavailable. Please try again.');
    const result = await verification.json();
    if (!result.success || result.hostname !== new URL(request.url).hostname) return reply(400, 'The security check failed or expired. Please try again.');

    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/email/sending/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CLOUDFLARE_EMAIL_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'noreply@thetourismlab.com',
        to: 'info@thetourismlab.com',
        reply_to: email,
        subject: 'New newsletter subscription',
        text: `Please add this address to The Tourism Lab newsletter:\n\n${email}`,
      }),
    });
    const sent = await response.json();
    if (!response.ok || sent.success !== true) {
      console.error(`Newsletter email failed (HTTP ${response.status}).`, JSON.stringify(sent.errors || []));
      return reply(502, 'Subscription failed. Please try again or email info@thetourismlab.com.');
    }
    return reply(200, 'Thank you! Your subscription request has been received.');
  } catch (error) {
    console.error('Newsletter service failed:', error);
    return reply(502, 'Subscription failed. Please try again or email info@thetourismlab.com.');
  }
}
