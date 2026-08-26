const requests = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const MAX_BODY_BYTES = 12_000;

const fieldSets = {
  contact: {
    required: ['name', 'email', 'opportunityType', 'message'],
    labels: [
      ['Name', 'name'], ['Work email', 'email'], ['Company / project', 'company'],
      ['Role', 'role'], ['Telegram / LinkedIn', 'contact'], ['Opportunity type', 'opportunityType'],
      ['Website', 'website'], ['Goal', 'message']
    ]
  },
  cv_request: {
    required: ['name', 'company', 'email', 'role', 'reason'],
    labels: [
      ['Name', 'name'], ['Company / organization', 'company'], ['Work email', 'email'],
      ['Role / relationship', 'role'], ['LinkedIn', 'linkedin'], ['Reason', 'reason']
    ]
  }
};

const clean = (value, maxLength = 3000) => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  .trim()
  .slice(0, maxLength);

const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 160;

const getClientIP = (req) => clean(req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || 'unknown', 100);

const isRateLimited = (ip) => {
  const now = Date.now();
  const current = requests.get(ip);
  if (!current || now - current.startedAt > WINDOW_MS) {
    requests.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS;
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return res.status(403).json({ ok: false, error: 'origin_not_allowed' });
    } catch {
      return res.status(403).json({ ok: false, error: 'origin_not_allowed' });
    }
  }

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) return res.status(413).json({ ok: false, error: 'payload_too_large' });

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  } catch {
    return res.status(400).json({ ok: false, error: 'invalid_json' });
  }

  if (clean(body.company_website, 200)) return res.status(200).json({ ok: true });

  const ip = getClientIP(req);
  if (isRateLimited(ip)) {
    res.setHeader('Retry-After', '600');
    return res.status(429).json({ ok: false, error: 'rate_limited' });
  }

  const kind = body.kind === 'cv_request' ? 'cv_request' : 'contact';
  const config = fieldSets[kind];
  const values = Object.fromEntries(config.labels.map(([, key]) => [key, clean(body[key], key === 'message' || key === 'reason' ? 3000 : 300)]));

  if (config.required.some((key) => !values[key])) return res.status(400).json({ ok: false, error: 'missing_required_fields' });
  if (!validEmail(values.email)) return res.status(400).json({ ok: false, error: 'invalid_email' });

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !to || !from) return res.status(503).json({ ok: false, error: 'email_not_configured' });

  const subject = kind === 'cv_request'
    ? `Portfolio CV request — ${values.name}`
    : `Portfolio opportunity — ${values.opportunityType}`;
  const text = [
    kind === 'cv_request' ? 'CV request' : 'Portfolio opportunity',
    '',
    ...config.labels.map(([label, key]) => `${label}: ${values[key] || '—'}`),
    '',
    'Submitted through the portfolio contact form. No form values should be copied into analytics.'
  ].join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], reply_to: values.email, subject, text })
    });
    if (!response.ok) return res.status(502).json({ ok: false, error: 'delivery_failed' });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ ok: false, error: 'delivery_failed' });
  }
}
