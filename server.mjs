import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { openAccounts } from './accounts.mjs';

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
const publicOrigin = process.env.RENEWAL_ORIGIN ? new URL(process.env.RENEWAL_ORIGIN) : null;
if (publicOrigin && (!['http:', 'https:'].includes(publicOrigin.protocol) || publicOrigin.href !== publicOrigin.origin + '/')) {
  throw new Error('RENEWAL_ORIGIN must be an origin such as https://renewal.example.com.');
}
const accounts = openAccounts(process.env);
const origins = publicOrigin
  ? new Map([[publicOrigin.host, publicOrigin.origin]])
  : new Map(['127.0.0.1', 'localhost'].map(host => [host + ':' + port, 'http://' + host + ':' + port]));
const secure = publicOrigin?.protocol === 'https:' ? '; Secure' : '';
const cookieName = secure ? '__Host-renewal_session' : 'renewal_session';
const sessionSeconds = 8 * 60 * 60;
const attemptsWindow = 15 * 60 * 1000;
const sessions = new Map();
const attempts = new Map();
let activeVerifications = 0;

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/preview.html', ['Renewal-Desk-Manual-Entry-Preview.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ...['model', 'ui', 'auth', 'app', 'requirements', 'cde-questions', 'cde-exam', 'medical', 'license', 'application', 'office-directory', 'appointment', 'flow', 'renewal-pdf', 'renewal', 'router']
    .map(name => ['/' + name + '.js', [name + '.js', 'text/javascript']]),
  ['/download.png', ['download.png', 'image/png']],
  ['/license-art.svg', ['license-art.svg', 'image/svg+xml']],
]);

function json(response, status, body) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  });
  response.end(JSON.stringify(body));
}

function sessionToken(request) {
  const prefix = cookieName + '=';
  const cookie = request.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(prefix));
  return cookie?.slice(prefix.length);
}

function setSessionCookie(response, token, maxAge) {
  const lifetime = maxAge === undefined ? '' : '; Max-Age=' + maxAge;
  response.setHeader('Set-Cookie', cookieName + '=' + token
    + '; Path=/; HttpOnly; SameSite=Strict' + lifetime + secure);
}

function sessionResult(token) {
  const session = sessions.get(token);
  const remaining = session ? session.expiresAt - Date.now() : 0;
  if (remaining <= 0) {
    if (token) sessions.delete(token);
    return { user: null };
  }
  return { user: session.user, expiresIn: Math.ceil(remaining / 1000) };
}

function prune(store, now) {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
}

setInterval(() => {
  const now = Date.now();
  prune(sessions, now);
  prune(attempts, now);
}, 60_000).unref();

async function submitAccount(request, response, registration) {
  let input;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > 4096) {
        request.resume();
        return json(response, 413, { error: 'The request is too large.' });
      }
      chunks.push(chunk);
    }
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return json(response, 400, { error: 'We could not read the form. Please try again.' });
  }

  const { email, username, password, remember } = input ?? {};
  if (registration) {
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return json(response, 400, { error: 'Enter an email address like you@example.com.' });
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 256) {
      return json(response, 400, { error: 'Choose a password with 12 to 256 characters.' });
    }
  } else if (typeof username !== 'string' || !username.trim() || username.length > 254 ||
      typeof password !== 'string' || !password || password.length > 256) {
    return json(response, 400, { error: 'Enter your email or username and password.' });
  }

  const now = Date.now();
  const attemptKey = (registration ? 'register:' : 'login:') + request.socket.remoteAddress;
  let bucket = attempts.get(attemptKey);
  if (!bucket || bucket.expiresAt <= now) {
    if (attempts.size >= 1000) prune(attempts, now);
    if (attempts.size >= 1000) return json(response, 503, { error: 'Please wait a moment and try again.' });
    bucket = { count: 0, expiresAt: now + attemptsWindow };
    attempts.set(attemptKey, bucket);
  }
  if (bucket.count >= (registration ? 5 : 10)) {
    response.setHeader('Retry-After', Math.ceil((bucket.expiresAt - now) / 1000));
    return json(response, 429, { error: 'Too many attempts. Wait a few minutes and try again.' });
  }
  if (activeVerifications >= 4) return json(response, 503, { error: 'Please wait a moment and try again.' });
  bucket.count += 1;
  activeVerifications += 1;
  let user;
  try {
    user = registration ? await accounts.register(email, password) : await accounts.authenticate(username, password);
  } finally {
    activeVerifications -= 1;
  }
  if (!user) {
    return registration
      ? json(response, 409, { error: 'This email already has an account. Sign in or use a different email.' })
      : json(response, 401, { error: 'Check your email or username and password, then try again.' });
  }

  const successStatus = registration ? 201 : 200;
  const previous = sessionToken(request);
  if (sessions.size >= 2000) prune(sessions, Date.now());
  if (sessions.size >= 2000 && !sessions.has(previous)) {
    if (registration) return json(response, successStatus, { user: null });
    return json(response, 503, { error: 'Sign-in is busy. Please try again shortly.' });
  }
  sessions.delete(previous);
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { user, expiresAt: Date.now() + sessionSeconds * 1000 });
  setSessionCookie(response, token, !registration && remember === false ? undefined : sessionSeconds);
  return json(response, successStatus, sessionResult(token));
}

async function handleAuth(request, response, path, origin) {
  const method = {
    '/api/auth/login': 'POST',
    '/api/auth/register': 'POST',
    '/api/auth/session': 'GET',
    '/api/auth/logout': 'POST',
  }[path];
  if (!method) return json(response, 404, { error: 'This sign-in page could not be found.' });
  if (request.method !== method) {
    response.setHeader('Allow', method);
    return json(response, 405, { error: 'This sign-in action is unavailable.' });
  }
  if (method === 'GET') return json(response, 200, sessionResult(sessionToken(request)));
  if ((request.headers.origin && request.headers.origin !== origin) ||
      request.headers['sec-fetch-site'] === 'cross-site') {
    return json(response, 403, { error: 'Return to the renewal page and try again.' });
  }
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json(response, 415, { error: 'We could not read the form. Please try again.' });
  }
  if (path === '/api/auth/login' || path === '/api/auth/register') {
    return submitAccount(request, response, path === '/api/auth/register');
  }

  sessions.delete(sessionToken(request));
  setSessionCookie(response, '', 0);
  return json(response, 200, { user: null });
}

const server = createServer({ headersTimeout: 8000, requestTimeout: 10000, connectionsCheckingInterval: 1000 }, async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  try {
    const origin = origins.get(request.headers.host);
    if (!origin) return json(response, 400, { error: 'Open the renewal site using its configured address.' });
    const path = request.url.split('?', 1)[0];
    if (path.startsWith('/api/')) return await handleAuth(request, response, path, origin);

    const asset = assets.get(path);
    if (!asset) return json(response, 404, { error: 'This page could not be found.' });
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.setHeader('Allow', 'GET, HEAD');
      return json(response, 405, { error: 'This action is unavailable.' });
    }
    const [file, type] = asset;
    const content = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, {
      'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type,
      'Content-Length': content.length,
      'Cache-Control': 'no-cache',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    if (!response.headersSent && !response.destroyed) {
      json(response, 500, { error: 'Something went wrong. Please try again.' });
    }
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('Renewal Desk is running at ' + (publicOrigin?.origin ?? 'http://127.0.0.1:' + port));
});
