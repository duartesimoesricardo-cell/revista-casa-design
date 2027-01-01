import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

export const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';
export const GOOGLE_CALLBACK_PATH = '/auth/callback';

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

interface SignedStatePayload {
  sid: string;
  nonceHash: string;
  codeVerifier: string;
  marketingOptIn?: boolean;
  exp: number;
}

export interface GoogleUserProfile {
  sub: string;
  name: string;
  email: string;
  emailVerified: boolean;
  picture?: string;
}

const globalStore = globalThis as typeof globalThis & {
  __casaDesignOAuthStates?: Map<string, PendingStateEntry>;
  __casaDesignConsumedStates?: Map<string, number>;
};

const pendingStates = (globalStore.__casaDesignOAuthStates ??= new Map());
const consumedStates = (globalStore.__casaDesignConsumedStates ??= new Map());

function cleanEnv(value: string | undefined): string {
  return (value || '').trim().replace(/^["']|["']$/g, '').trim();
}

export function getGoogleOAuthConfig(): { clientId: string; clientSecret: string } | null {
  const clientId = cleanEnv(process.env['GOOGLE_CLIENT_ID']);
  const clientSecret = cleanEnv(process.env['GOOGLE_CLIENT_SECRET']);
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(getGoogleOAuthConfig());
}

export function getAppUrl(): string {
  const configured = cleanEnv(process.env['APP_URL']);
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const vercelUrl = cleanEnv(process.env['VERCEL_PROJECT_PRODUCTION_URL'] || process.env['VERCEL_URL']);
  if (vercelUrl) {
    const withProto = /^https?:\/\//i.test(vercelUrl) ? vercelUrl : `https://${vercelUrl}`;
    return withProto.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader || typeof originHeader !== 'string') return false;
  try {
    return new URL(originHeader).origin === getExpectedOrigin();
  } catch {
    return false;
  }
}

export function getGoogleRedirectUri(): string {
  return `${getAppUrl()}${GOOGLE_CALLBACK_PATH}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64UrlSha256(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('base64url');
}

function pruneMaps(): void {
  const now = Date.now();
  for (const [k, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(k);
  }
  for (const [k, exp] of consumedStates.entries()) {
    if (exp <= now) consumedStates.delete(k);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  while (consumedStates.size >= MAX_PENDING_STATES) {
    const oldestKey = consumedStates.keys().next().value;
    if (!oldestKey) break;
    consumedStates.delete(oldestKey);
  }
}

function signPayload(payload: SignedStatePayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedPayload(token: string, secret: string): SignedStatePayload | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<SignedStatePayload>;
    if (
      typeof parsed.sid !== 'string' ||
      typeof parsed.nonceHash !== 'string' ||
      typeof parsed.codeVerifier !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    return parsed as SignedStatePayload;
  } catch {
    return null;
  }
}

export function createGoogleAuthorizationRequest(
  secret: string,
  options?: { marketingOptIn?: boolean },
): {
  authUrl: string;
  nonce: string;
} {
  const config = getGoogleOAuthConfig();
  if (!config) {
    throw new Error('GOOGLE_OAUTH_NOT_CONFIGURED');
  }

  pruneMaps();

  const sid = crypto.randomBytes(24).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const nonceHash = sha256Hex(nonce);
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = base64UrlSha256(codeVerifier);
  const exp = Date.now() + STATE_TTL_MS;
  const marketingOptIn = Boolean(options?.marketingOptIn);

  pendingStates.set(sid, { nonceHash, expiresAt: exp });

  const state = signPayload({ sid, nonceHash, codeVerifier, marketingOptIn, exp }, secret);

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: getGoogleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  return {
    authUrl: `${GOOGLE_AUTH_URL}?${params.toString()}`,
    nonce,
  };
}

export function consumeGoogleOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  secret: string,
): { valid: true; codeVerifier: string; marketingOptIn: boolean } | { valid: false } {
  if (!incomingState || !cookieNonce) return { valid: false };

  const decoded = verifySignedPayload(incomingState, secret);
  if (!decoded) return { valid: false };

  const now = Date.now();
  if (decoded.exp <= now) {
    pendingStates.delete(decoded.sid);
    return { valid: false };
  }

  if (consumedStates.has(decoded.sid)) {
    return { valid: false };
  }

  const stored = pendingStates.get(decoded.sid);
  if (stored) {
    pendingStates.delete(decoded.sid);
    if (stored.expiresAt <= now) return { valid: false };
  }

  consumedStates.set(decoded.sid, decoded.exp);

  const expectedHex = stored ? stored.nonceHash : decoded.nonceHash;
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false };
  }

  return {
    valid: true,
    codeVerifier: decoded.codeVerifier,
    marketingOptIn: Boolean(decoded.marketingOptIn),
  };
}

export function isHttpsRequest(req: IncomingMessage): boolean {
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  const appUrl = getAppUrl();
  if (appUrl.startsWith('https://')) return true;
  return Boolean((req as { secure?: boolean }).secure);
}

function appendSetCookie(res: ServerResponse, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export function setOAuthStateCookie(req: IncomingMessage, res: ServerResponse, nonce: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${OAUTH_STATE_COOKIE_NAME}=${encodeURIComponent(nonce)}`,
    `Path=${GOOGLE_CALLBACK_PATH}`,
    'Max-Age=600',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) parts.push('Secure');
  appendSetCookie(res, parts.join('; '));
}

export function clearOAuthStateCookie(req: IncomingMessage, res: ServerResponse): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${OAUTH_STATE_COOKIE_NAME}=`,
    `Path=${GOOGLE_CALLBACK_PATH}`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) parts.push('Secure');
  appendSetCookie(res, parts.join('; '));
}

function sanitizeHttpsAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function exchangeGoogleCodeForProfile(
  code: string,
  codeVerifier: string,
): Promise<GoogleUserProfile> {
  const config = getGoogleOAuthConfig();
  if (!config) {
    throw new Error('Google OAuth não está configurado no servidor.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        code_verifier: codeVerifier,
        redirect_uri: getGoogleRedirectUri(),
      }),
      signal: controller.signal,
    });

    const tokenText = await tokenRes.text();
    let tokenData: { access_token?: string; error?: string; error_description?: string } = {};
    try {
      tokenData = JSON.parse(tokenText) as typeof tokenData;
    } catch {
      throw new Error('Resposta inválida ao validar credenciais do Google.');
    }

    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Falha na autenticação com o Google.');
    }

    const userRes = await fetch(GOOGLE_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    const userText = await userRes.text();
    let userData: {
      sub?: string;
      name?: string;
      given_name?: string;
      email?: string;
      email_verified?: boolean;
      picture?: string;
    } = {};
    try {
      userData = JSON.parse(userText) as typeof userData;
    } catch {
      throw new Error('Não foi possível ler os dados da conta Google.');
    }

    if (!userRes.ok || !userData.sub || !userData.email) {
      throw new Error('A conta Google não retornou um e-mail válido.');
    }

    if (userData.email_verified !== true) {
      throw new Error('Seu e-mail Google precisa estar verificado para acessar.');
    }

    const fallbackName = userData.email.split('@')[0] || 'Leitor Google';
    const rawName = (userData.name || userData.given_name || fallbackName).replace(/\s+/g, ' ').trim();
    const safeName = rawName.replace(/[<>]/g, '').slice(0, 120) || 'Leitor Google';

    return {
      sub: userData.sub,
      name: safeName,
      email: userData.email.trim().toLowerCase().slice(0, 180),
      emailVerified: true,
      picture: sanitizeHttpsAvatarUrl(userData.picture),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Falha na autenticação com o Google.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Acesso com Google confirmado. Esta janela será fechada automaticamente.'
    : 'Não foi possível concluir o acesso com o Google. Você pode fechar esta janela e tentar novamente.';

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Login Google — Casa &amp; Design</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #F7F4ED; color: #1C1917; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      p { max-width: 360px; line-height: 1.5; font-size: 14px; }
    </style>
  </head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
