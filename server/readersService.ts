import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import {
  clearOAuthStateCookie,
  consumeGoogleOAuthState,
  createGoogleAuthorizationRequest,
  exchangeGoogleCodeForProfile,
  getGoogleRedirectUri,
  isAllowedRequestOrigin,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
  renderOAuthCallbackHtml,
  setOAuthStateCookie,
} from './googleOAuth.ts';
import { getEmailComplianceConfig, verifyUnsubscribeToken } from './emailCompliance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Load .env and optional local supabase-config files without ever exposing them publicly
dotenv.config({ path: path.join(ROOT_DIR, '.env') });
for (const candidate of ['supabase-config', 'supabase-config.env', '.env.supabase-config']) {
  const candidatePath = path.join(ROOT_DIR, candidate);
  if (fs.existsSync(candidatePath)) {
    dotenv.config({ path: candidatePath, override: false });
  }
}

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  ip?: string;
  protocol?: string;
  secure?: boolean;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => void;
}

interface SupabaseEnvConfig {
  url: string;
  key: string;
  profilesTable: string;
}

function cleanEnvValue(val: string | undefined): string {
  return (val || '').trim().replace(/^["']|["']$/g, '').trim();
}

function resolveSupabaseConfig(): SupabaseEnvConfig | null {
  let url = cleanEnvValue(process.env.SUPABASE_URL);
  let key = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY);
  let profilesTable = cleanEnvValue(process.env.SUPABASE_PROFILES_TABLE) || 'profiles';

  const rawJson = (process.env.SUPABASE_CONFIG || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (!url && typeof parsed.url === 'string') url = cleanEnvValue(parsed.url);
      if (!url && typeof parsed.supabaseUrl === 'string') url = cleanEnvValue(parsed.supabaseUrl);
      if (!key && typeof parsed.serviceRoleKey === 'string') key = cleanEnvValue(parsed.serviceRoleKey);
      if (!key && typeof parsed.anonKey === 'string') key = cleanEnvValue(parsed.anonKey);
      if (!key && typeof parsed.key === 'string') key = cleanEnvValue(parsed.key);
      if (typeof parsed.profilesTable === 'string' && parsed.profilesTable.trim()) {
        profilesTable = cleanEnvValue(parsed.profilesTable);
      }
    } catch {
      console.warn('[config] SUPABASE_CONFIG env variable is not valid JSON.');
    }
  }

  if (!url || !key) return null;

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return null;
    }
    url = parsedUrl.origin;
  } catch {
    return null;
  }

  if (profilesTable.startsWith('public.')) {
    profilesTable = profilesTable.slice('public.'.length);
  }

  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(profilesTable)) {
    profilesTable = 'profiles';
  }

  return { url, key, profilesTable };
}

const supabaseConfig = resolveSupabaseConfig();
const supabase: SupabaseClient | null = supabaseConfig
  ? createClient(supabaseConfig.url, supabaseConfig.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

function resolveSessionSecret(): string {
  const explicit = cleanEnvValue(process.env.SESSION_SECRET);
  if (explicit.length >= 32) {
    return explicit;
  }
  // Derive a deterministic key across serverless isolates from private server-only env vars only
  const privateSeed = [
    cleanEnvValue(process.env.GOOGLE_CLIENT_SECRET),
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY),
  ]
    .filter(Boolean)
    .join('|');
  if (privateSeed) {
    return crypto
      .createHmac('sha256', privateSeed)
      .update('casa-design-session-secret-v1')
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();

const SESSION_COOKIE_NAME = 'cd_reader_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000);

interface SessionPayload {
  sid: string;
  profileId?: string;
  name: string;
  phoneMasked?: string;
  email?: string;
  avatarUrl?: string;
  provider?: 'phone' | 'google';
  marketingOptIn?: boolean;
  iat: number;
  exp: number;
}

function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function applySecurityHeaders(res: ServerResponse, includeCsp: boolean): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (includeCsp) {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' https://www.googletagmanager.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob: https://www.google-analytics.com https://lh3.googleusercontent.com",
        "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com",
        "worker-src 'self' blob:",
        "child-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
      ].join('; '),
    );
  }
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      typeof decoded.sid !== 'string' ||
      typeof decoded.name !== 'string' ||
      (decoded.profileId !== undefined && typeof decoded.profileId !== 'string') ||
      (decoded.phoneMasked !== undefined && typeof decoded.phoneMasked !== 'string') ||
      (decoded.email !== undefined && typeof decoded.email !== 'string') ||
      (decoded.avatarUrl !== undefined && typeof decoded.avatarUrl !== 'string') ||
      (decoded.marketingOptIn !== undefined && typeof decoded.marketingOptIn !== 'boolean') ||
      typeof decoded.exp !== 'number' ||
      Date.now() > decoded.exp
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(req: ApiRequest): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractSessionWithToken(
  req: ApiRequest,
): { session: SessionPayload; token: string } | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = verifySession(bearerToken);
    if (verified) return { session: verified, token: bearerToken };
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  const verified = verifySession(cookieToken);
  if (verified && cookieToken) return { session: verified, token: cookieToken };
  return null;
}

function extractSession(req: ApiRequest): SessionPayload | null {
  return extractSessionWithToken(req)?.session ?? null;
}

function isSecureRequest(req: ApiRequest): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure || req.protocol === 'https');
}

function appendCookieHeader(res: ApiResponse, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

function setSessionCookieHeader(req: ApiRequest, res: ApiResponse, token: string): void {
  const secure = isSecureRequest(req);
  // Avoid Partitioned (CHIPS) so the cookie set in the OAuth popup callback is visible inside the preview iframe
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SEC}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  appendCookieHeader(res, parts.join('; '));
}

function clearSessionCookieHeader(req: ApiRequest, res: ApiResponse): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  appendCookieHeader(res, parts.join('; '));
}

function isCsrfValid(req: ApiRequest): boolean {
  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || '';
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader).split(',')[0].trim();

  if (typeof origin === 'string' && origin.trim()) {
    if (isAllowedRequestOrigin(origin)) {
      return true;
    }
    if (host) {
      try {
        return new URL(origin).host === host;
      } catch {
        return false;
      }
    }
    return false;
  }

  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 15;

function getClientIp(req: ApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function allowRateLimit(req: ApiRequest): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);

  if (timestamps.length >= RATE_MAX_ATTEMPTS) {
    return false;
  }

  timestamps.push(now);
  rateBuckets.set(ip, timestamps);

  if (rateBuckets.size > 1000) {
    for (const [key, list] of rateBuckets.entries()) {
      if (list.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateBuckets.delete(key);
      }
    }
  }

  return true;
}

function sanitizeFullName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length < 2 || normalized.length > 120) return null;
  if (/[<>]/.test(normalized) || /[\u0000-\u001F\u007F]/.test(normalized)) return null;
  return normalized;
}

function normalizeAndFormatPhone(raw: unknown): { formatted: string; masked: string } | null {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.length < 10 || digits.length > 11) return null;
  if (/^(\d)\1+$/.test(digits)) return null;

  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  const formatted =
    rest.length === 9
      ? `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`
      : `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  const masked = `(${ddd}) •••••-${digits.slice(-4)}`;

  return { formatted, masked };
}

async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= 16 * 1024) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function toPublicReader(session: SessionPayload): {
  fullName: string;
  phoneMasked?: string;
  email?: string;
  avatarUrl?: string;
  authProvider: 'phone' | 'google';
  needsPhone: boolean;
  marketingOptIn: boolean;
} {
  return {
    fullName: session.name,
    ...(session.phoneMasked ? { phoneMasked: session.phoneMasked } : {}),
    ...(session.email ? { email: session.email } : {}),
    ...(session.avatarUrl ? { avatarUrl: session.avatarUrl } : {}),
    authProvider: session.provider === 'google' ? 'google' : 'phone',
    needsPhone: session.provider === 'google' && !session.phoneMasked,
    marketingOptIn: Boolean(session.marketingOptIn),
  };
}

async function findExistingProfileByEmail(email: string): Promise<{
  exists: boolean;
  rowId?: string;
  fullName?: string;
  phoneMasked?: string;
}> {
  if (!supabase || !supabaseConfig || !email) return { exists: false };
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return { exists: false };

  let exists = false;
  let rowId: string | undefined;
  let fullName: string | undefined;
  let phoneMasked: string | undefined;

  const inspectRows = (
    rows: Array<{
      id?: string | number | null;
      full_name?: string | null;
      email?: string | null;
      phone?: string | null;
    }> | null,
    requireExactJs: boolean,
  ) => {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (requireExactJs) {
        const rowEmail = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
        if (rowEmail !== normalizedEmail) continue;
      }
      exists = true;
      if (!rowId && typeof row.id !== 'undefined' && row.id !== null) {
        rowId = String(row.id);
      }
      if (!fullName && typeof row.full_name === 'string' && row.full_name.trim()) {
        fullName = row.full_name.trim();
      }
      if (!phoneMasked && row.phone) {
        const parsed = normalizeAndFormatPhone(row.phone);
        if (parsed) phoneMasked = parsed.masked;
      }
    }
  };

  try {
    const { data: exactRows, error: exactError } = await supabase
      .from(supabaseConfig.profilesTable)
      .select('id, full_name, email, phone')
      .eq('email', normalizedEmail)
      .limit(20);

    if (exactError) {
      console.error('[supabase] lookup profile error:', {
        code: exactError.code,
        message: exactError.message,
      });
    } else {
      inspectRows(
        exactRows as Array<{
          id?: string | number | null;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
        }>,
        false,
      );
    }

    if (!phoneMasked || !rowId) {
      const escapedPattern = normalizedEmail.replace(/[%_\\]/g, '\\$&');
      const { data: ilikeRows, error: ilikeError } = await supabase
        .from(supabaseConfig.profilesTable)
        .select('id, full_name, email, phone')
        .ilike('email', escapedPattern)
        .limit(20);

      if (ilikeError) {
        console.error('[supabase] lookup profile (ilike) error:', {
          code: ilikeError.code,
          message: ilikeError.message,
        });
      } else {
        inspectRows(
          ilikeRows as Array<{
            id?: string | number | null;
            full_name?: string | null;
            email?: string | null;
            phone?: string | null;
          }>,
          true,
        );
      }
    }
  } catch (err) {
    console.error(
      '[supabase] lookup profile unexpected error:',
      err instanceof Error ? err.message : 'unknown',
    );
  }

  return { exists, rowId, fullName, phoneMasked };
}

async function findExistingPhoneMaskedByEmail(email: string): Promise<string | undefined> {
  const profile = await findExistingProfileByEmail(email);
  return profile.phoneMasked;
}

async function refreshGoogleSessionPhoneIfMissing(
  req: ApiRequest,
  res: ApiResponse,
  active: { session: SessionPayload; token: string },
): Promise<{ session: SessionPayload; token: string }> {
  if (active.session.provider !== 'google' || active.session.phoneMasked || !active.session.email) {
    return active;
  }

  const existingPhoneMasked = await findExistingPhoneMaskedByEmail(active.session.email);
  if (!existingPhoneMasked) {
    return active;
  }

  const now = Date.now();
  const upgradedSession: SessionPayload = {
    ...active.session,
    phoneMasked: existingPhoneMasked,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const upgradedToken = signSession(upgradedSession);
  setSessionCookieHeader(req, res, upgradedToken);
  return { session: upgradedSession, token: upgradedToken };
}

export async function handleHealth(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  sendJson(res, 200, {
    ok: true,
    supabaseConfigured: Boolean(supabase),
    googleOAuthConfigured: isGoogleOAuthConfigured(),
  });
}

export async function handleGetSession(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  const rawActive = extractSessionWithToken(req);
  if (!rawActive) {
    sendJson(res, 200, {
      authenticated: false,
      reader: null,
      googleConfigured: isGoogleOAuthConfigured(),
    });
    return;
  }
  const active = await refreshGoogleSessionPhoneIfMissing(req, res, rawActive);
  sendJson(res, 200, {
    authenticated: true,
    reader: toPublicReader(active.session),
    token: active.token,
    googleConfigured: isGoogleOAuthConfigured(),
  });
}

export async function handleAuthStatus(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  const rawActive = extractSessionWithToken(req);
  const active = rawActive ? await refreshGoogleSessionPhoneIfMissing(req, res, rawActive) : null;
  sendJson(res, 200, {
    connected: Boolean(active),
    authenticated: Boolean(active),
    reader: active ? toPublicReader(active.session) : null,
    ...(active ? { token: active.token } : {}),
    googleConfigured: isGoogleOAuthConfigured(),
  });
}

export async function handleGoogleAuthUrl(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isGoogleOAuthConfigured()) {
    sendJson(res, 503, {
      error:
        'Login com Google ainda não configurado no servidor. Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis de ambiente.',
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
      redirectUri: getGoogleRedirectUri(),
    });
    return;
  }

  try {
    const parsedReqUrl = new URL(req.url || '/', 'http://localhost');
    const marketingOptIn = parsedReqUrl.searchParams.get('marketingOptIn') === '1';
    const { authUrl, nonce } = createGoogleAuthorizationRequest(SESSION_SECRET, { marketingOptIn });
    setOAuthStateCookie(req, res, nonce);
    sendJson(res, 200, { url: authUrl });
  } catch {
    sendJson(res, 500, { error: 'Não foi possível iniciar o login com Google.' });
  }
}

export async function handleGoogleAuthCallback(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  const sendHtml = (statusCode: number, html: string) => {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(html);
  };

  clearOAuthStateCookie(req, res);

  if (req.method !== 'GET') {
    sendHtml(405, renderOAuthCallbackHtml(false, 'Método não permitido.'));
    return;
  }

  const rawUrl = req.url || '/';
  const parsedUrl = new URL(rawUrl, 'http://localhost');
  const oauthError = parsedUrl.searchParams.get('error') || undefined;
  const code = parsedUrl.searchParams.get('code') || undefined;
  const state = parsedUrl.searchParams.get('state') || undefined;
  const cookies = parseCookies(req);
  const stateNonce = cookies[OAUTH_STATE_COOKIE_NAME];

  if (oauthError) {
    const friendly =
      oauthError === 'access_denied'
        ? 'Login com Google cancelado.'
        : 'Não foi possível autorizar sua conta Google.';
    sendHtml(400, renderOAuthCallbackHtml(false, friendly));
    return;
  }

  const consumed = consumeGoogleOAuthState(state, stateNonce, SESSION_SECRET);
  if (!code || !consumed.valid) {
    sendHtml(
      400,
      renderOAuthCallbackHtml(
        false,
        'Sessão de login expirada ou inválida. Verifique se os cookies estão permitidos e tente novamente.',
      ),
    );
    return;
  }

  try {
    const profile = await exchangeGoogleCodeForProfile(code, consumed.codeVerifier);

    const normalizedEmail = profile.email.trim().toLowerCase();
    let existingPhoneMasked: string | undefined;
    let sessionDisplayName = profile.name;

    // If an account with this verified Google email already exists, sign in WITHOUT modifying any Supabase row
    if (supabase && supabaseConfig) {
      try {
        const existingProfile = await findExistingProfileByEmail(normalizedEmail);
        existingPhoneMasked = existingProfile.phoneMasked;
        if (existingProfile.fullName) {
          sessionDisplayName = existingProfile.fullName;
        }

        if (!existingProfile.exists) {
          const newGoogleId = crypto.randomUUID();
          let { error: insertError } = await supabase
            .from(supabaseConfig.profilesTable)
            .insert([
              {
                id: newGoogleId,
                full_name: profile.name,
                email: normalizedEmail,
              },
            ]);
          let createdGoogleId: string | undefined = insertError ? undefined : newGoogleId;
          if (insertError && insertError.code === '22P02') {
            const retry = await supabase
              .from(supabaseConfig.profilesTable)
              .insert([{ full_name: profile.name, email: normalizedEmail }])
              .select('id')
              .maybeSingle();
            insertError = retry.error;
            if (!retry.error && retry.data && typeof retry.data.id !== 'undefined' && retry.data.id !== null) {
              createdGoogleId = String(retry.data.id);
            }
          }
          if (!insertError && consumed.marketingOptIn) {
            await tryUpdateMarketingOptIn(
              { email: normalizedEmail, profileId: createdGoogleId },
              true,
            );
          }
        }
      } catch (err) {
        console.error(
          '[supabase] google callback profile error:',
          err instanceof Error ? err.message : 'unknown',
        );
      }
    }

    const now = Date.now();
    const sessionPayload: SessionPayload = {
      sid: crypto.randomUUID(),
      name: sessionDisplayName,
      email: normalizedEmail,
      ...(existingPhoneMasked ? { phoneMasked: existingPhoneMasked } : {}),
      avatarUrl: profile.picture,
      provider: 'google',
      marketingOptIn: consumed.marketingOptIn,
      iat: now,
      exp: now + SESSION_TTL_MS,
    };
    const sessionToken = signSession(sessionPayload);
    setSessionCookieHeader(req, res, sessionToken);

    sendHtml(200, renderOAuthCallbackHtml(true));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha ao autenticar com o Google.';
    console.error('[google-oauth] callback error:', message);
    // Avoid 502/503/504 because preview proxies intercept them and drop Set-Cookie headers
    sendHtml(500, renderOAuthCallbackHtml(false, message));
  }
}

export async function handleIdentifyReader(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isCsrfValid(req)) {
    sendJson(res, 403, { error: 'Solicitação não autorizada.' });
    return;
  }

  if (!allowRateLimit(req)) {
    sendJson(res, 429, {
      error: 'Muitas tentativas em sequência. Aguarde alguns minutos antes de tentar novamente.',
    });
    return;
  }

  const body = await readJsonBody(req);
  const fullName = sanitizeFullName(body?.fullName);
  const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const hasPhoneInput = rawPhone.replace(/\D/g, '').length > 0;
  const phoneResult = hasPhoneInput ? normalizeAndFormatPhone(rawPhone) : null;
  const consentAccepted = body?.consentAccepted === true;
  const marketingOptIn = body?.marketingOptIn === true;

  if (!fullName) {
    sendJson(res, 400, { error: 'Informe um nome completo válido (2 a 120 caracteres).' });
    return;
  }

  if (hasPhoneInput && !phoneResult) {
    sendJson(res, 400, {
      error: 'Se informar o WhatsApp, digite um número válido com DDD (10 ou 11 dígitos).',
    });
    return;
  }

  if (!consentAccepted) {
    sendJson(res, 400, {
      error: 'É necessário aceitar a Política de Privacidade e os Termos de Uso.',
    });
    return;
  }

  if (!supabase || !supabaseConfig) {
    sendJson(res, 503, {
      error:
        'Conexão com o banco de dados não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const newProfileId = crypto.randomUUID();
    let createdProfileId: string | undefined = newProfileId;
    const baseRow: Record<string, unknown> = {
      full_name: fullName,
      ...(phoneResult ? { phone: phoneResult.formatted } : {}),
    };
    let { error: insertError } = await supabase
      .from(supabaseConfig.profilesTable)
      .insert([{ id: newProfileId, ...baseRow }]);

    // If profiles.id uses an integer/serial or auto-generated default, retry without explicit id
    if (insertError && insertError.code === '22P02') {
      createdProfileId = undefined;
      const retry = await supabase
        .from(supabaseConfig.profilesTable)
        .insert([baseRow])
        .select('id')
        .maybeSingle();
      insertError = retry.error;
      if (!retry.error && retry.data && typeof retry.data.id !== 'undefined' && retry.data.id !== null) {
        createdProfileId = String(retry.data.id);
      }
    }

    if (insertError?.code === '23505') {
      createdProfileId = undefined;
    }

    if (insertError && insertError.code !== '23505') {
      console.error('[supabase] insert error:', {
        code: insertError.code,
        message: insertError.message,
        hint: insertError.hint,
      });

      const msgLower = (insertError.message || '').toLowerCase();
      const isAuthError =
        msgLower.includes('api key') ||
        msgLower.includes('invalid') && msgLower.includes('key') ||
        msgLower.includes('jwt') ||
        insertError.code === 'PGRST301';

      let userMessage = `Não foi possível concluir seu registro no momento (código: ${
        insertError.code || 'erro_db'
      }).`;

      if (isAuthError) {
        userMessage =
          'Chave ou URL do Supabase inválida no servidor. Verifique SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.';
      } else if (insertError.code === '42501') {
        userMessage =
          'Permissão bloqueada pelo RLS do Supabase (código 42501). Configure a Secret key em SUPABASE_SERVICE_ROLE_KEY na Vercel.';
      } else if (insertError.code === '42P01' || insertError.code === 'PGRST205') {
        userMessage =
          'Tabela de leitores não encontrada no Supabase. Verifique se SUPABASE_PROFILES_TABLE está configurada como profiles.';
      } else if (insertError.code === '42703' || insertError.code === 'PGRST204') {
        userMessage =
          'As colunas da tabela no Supabase precisam incluir full_name e phone.';
      } else if (insertError.code === '23502' && !phoneResult) {
        userMessage =
          'A coluna phone no Supabase está como obrigatória (NOT NULL). Permita valores nulos nela para liberar o acesso sem telefone.';
      } else if (insertError.code === 'PGRST125') {
        userMessage =
          'Caminho da URL do Supabase inválido (PGRST125). Use em SUPABASE_URL apenas o endereço base https://seu-projeto.supabase.co (sem /rest/v1).';
      }

      sendJson(res, isAuthError ? 503 : 502, {
        error: userMessage,
      });
      return;
    }

    if (createdProfileId && marketingOptIn) {
      await tryUpdateMarketingOptIn({ profileId: createdProfileId }, true);
    }

    const now = Date.now();
    const sessionPayload: SessionPayload = {
      sid: crypto.randomUUID(),
      ...(createdProfileId ? { profileId: createdProfileId } : {}),
      name: fullName,
      ...(phoneResult ? { phoneMasked: phoneResult.masked } : {}),
      provider: 'phone',
      marketingOptIn,
      iat: now,
      exp: now + SESSION_TTL_MS,
    };
    const sessionToken = signSession(sessionPayload);
    setSessionCookieHeader(req, res, sessionToken);

    sendJson(res, 200, {
      authenticated: true,
      reader: toPublicReader(sessionPayload),
      token: sessionToken,
    });
  } catch (err) {
    console.error('[supabase] unexpected error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 500, {
      error: 'Erro interno ao processar a identificação.',
    });
  }
}

export async function handleCompleteReaderPhone(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isCsrfValid(req)) {
    sendJson(res, 403, { error: 'Solicitação não autorizada.' });
    return;
  }

  if (!allowRateLimit(req)) {
    sendJson(res, 429, {
      error: 'Muitas tentativas em sequência. Aguarde alguns minutos antes de tentar novamente.',
    });
    return;
  }

  const session = extractSession(req);
  const canSaveAsGoogle = Boolean(session && session.provider === 'google' && session.email);
  const canSaveAsPhoneProfile = Boolean(session && session.provider === 'phone' && session.profileId);
  if (!session || (!canSaveAsGoogle && !canSaveAsPhoneProfile)) {
    sendJson(res, 401, { error: 'Faça login antes de informar seu telefone.' });
    return;
  }

  const body = await readJsonBody(req);
  const phoneResult = normalizeAndFormatPhone(body?.phone);
  const consentAccepted = body?.consentAccepted === true;
  const marketingOptIn = body?.marketingOptIn === true;

  if (!phoneResult) {
    sendJson(res, 400, {
      error: 'Informe um número de telefone válido com DDD (10 ou 11 dígitos).',
    });
    return;
  }

  if (!consentAccepted) {
    sendJson(res, 400, {
      error: 'É necessário aceitar a Política de Privacidade e os Termos de Uso.',
    });
    return;
  }

  if (!supabase || !supabaseConfig) {
    sendJson(res, 503, {
      error:
        'Conexão com o banco de dados não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    if (!canSaveAsGoogle && canSaveAsPhoneProfile && session.profileId) {
      const { data: updatedRows, error: phoneUpdateError } = await supabase
        .from(supabaseConfig.profilesTable)
        .update({ phone: phoneResult.formatted })
        .eq('id', session.profileId)
        .is('phone', null)
        .select('id, phone');

      if (phoneUpdateError) {
        if (phoneUpdateError.code === '23505') {
          sendJson(res, 409, {
            error: 'Este número de WhatsApp já está vinculado a outra conta.',
          });
          return;
        }
        console.error('[supabase] profileId phone update error:', {
          code: phoneUpdateError.code,
          message: phoneUpdateError.message,
        });
        sendJson(res, 502, {
          error: 'Não foi possível salvar seu WhatsApp no momento.',
        });
        return;
      }

      let resolvedPhoneMasked = phoneResult.masked;
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        const { data: existingRow } = await supabase
          .from(supabaseConfig.profilesTable)
          .select('id, phone')
          .eq('id', session.profileId)
          .maybeSingle();

        if (!existingRow) {
          sendJson(res, 404, {
            error: 'Seu cadastro não foi encontrado. Saia e identifique-se novamente.',
          });
          return;
        }
        if (existingRow.phone) {
          const parsedExisting = normalizeAndFormatPhone(existingRow.phone);
          if (parsedExisting) {
            resolvedPhoneMasked = parsedExisting.masked;
          }
        }
      }

      const nextMarketingOptIn = marketingOptIn || Boolean(session.marketingOptIn);
      if (marketingOptIn) {
        await tryUpdateMarketingOptIn({ profileId: session.profileId }, true);
      }

      const now = Date.now();
      const updatedSession: SessionPayload = {
        ...session,
        phoneMasked: resolvedPhoneMasked,
        marketingOptIn: nextMarketingOptIn,
        iat: now,
        exp: now + SESSION_TTL_MS,
      };
      const sessionToken = signSession(updatedSession);
      setSessionCookieHeader(req, res, sessionToken);
      sendJson(res, 200, {
        authenticated: true,
        reader: toPublicReader(updatedSession),
        token: sessionToken,
      });
      return;
    }

    const normalizedEmail = (session.email || '').trim().toLowerCase();

    // If this verified email already has a saved phone in Supabase, keep all existing data untouched
    const existingAccount = await findExistingProfileByEmail(normalizedEmail);
    if (existingAccount.phoneMasked) {
      const now = Date.now();
      const refreshedSession: SessionPayload = {
        ...session,
        name: existingAccount.fullName || session.name,
        phoneMasked: existingAccount.phoneMasked,
        iat: now,
        exp: now + SESSION_TTL_MS,
      };
      const sessionToken = signSession(refreshedSession);
      setSessionCookieHeader(req, res, sessionToken);
      sendJson(res, 200, {
        authenticated: true,
        reader: toPublicReader(refreshedSession),
        token: sessionToken,
      });
      return;
    }

    const tryLinkExistingPhoneRow = async (): Promise<'linked' | 'conflict' | 'error'> => {
      if (!supabase || !supabaseConfig) return 'error';
      const { data: existingPhoneRows, error: findPhoneError } = await supabase
        .from(supabaseConfig.profilesTable)
        .select('email, phone')
        .eq('phone', phoneResult.formatted)
        .limit(5);

      if (findPhoneError) {
        console.error('[supabase] find existing phone error:', {
          code: findPhoneError.code,
          message: findPhoneError.message,
        });
        return 'error';
      }

      const rows = (existingPhoneRows || []) as Array<{ email?: string | null; phone?: string | null }>;
      const ownRow = rows.find(
        (r) => typeof r.email === 'string' && r.email.trim().toLowerCase() === normalizedEmail,
      );
      if (ownRow) {
        return 'linked';
      }

      const unclaimedRow = rows.find((r) => !r.email || !String(r.email).trim());
      if (unclaimedRow) {
        // Only attach the verified Google email without overwriting existing full_name
        const { data: linkedRows, error: linkError } = await supabase
          .from(supabaseConfig.profilesTable)
          .update({ email: normalizedEmail })
          .eq('phone', phoneResult.formatted)
          .is('email', null)
          .select('phone');

        if (linkError) {
          console.error('[supabase] link unclaimed phone error:', {
            code: linkError.code,
            message: linkError.message,
          });
          return 'error';
        }

        if (Array.isArray(linkedRows) && linkedRows.length > 0) {
          // Clean up any empty-phone duplicate rows previously created for this Google email
          await supabase
            .from(supabaseConfig.profilesTable)
            .delete()
            .eq('email', normalizedEmail)
            .is('phone', null);
          return 'linked';
        }
      }

      return 'conflict';
    };

    // Only fill phone where phone is currently NULL; never overwrite existing full_name or existing phone
    let { data: updatedRows, error: updateError } = await supabase
      .from(supabaseConfig.profilesTable)
      .update({ phone: phoneResult.formatted })
      .eq('email', normalizedEmail)
      .is('phone', null)
      .select('phone');

    // Fallback for legacy mixed-case email rows verified strictly in JS
    if (!updateError && (!updatedRows || updatedRows.length === 0) && existingAccount.exists && existingAccount.rowId) {
      const byIdResult = await supabase
        .from(supabaseConfig.profilesTable)
        .update({ phone: phoneResult.formatted })
        .eq('id', existingAccount.rowId)
        .is('phone', null)
        .select('phone');
      updatedRows = byIdResult.data;
      updateError = byIdResult.error;
    }

    if (updateError) {
      if (updateError.code === '23505') {
        const linkResult = await tryLinkExistingPhoneRow();
        if (linkResult === 'conflict') {
          sendJson(res, 409, {
            error: 'Este número de WhatsApp já está vinculado a outra conta.',
          });
          return;
        }
        if (linkResult === 'error') {
          sendJson(res, 502, {
            error: 'Não foi possível vincular seu telefone à conta Google no momento.',
          });
          return;
        }
      } else {
        console.error('[supabase] update phone error:', {
          code: updateError.code,
          message: updateError.message,
        });
        sendJson(res, 502, {
          error: `Não foi possível salvar seu telefone no momento (código: ${updateError.code || 'erro_db'}).`,
        });
        return;
      }
    } else if (!updatedRows || updatedRows.length === 0) {
      let { error: insertError } = await supabase
        .from(supabaseConfig.profilesTable)
        .insert([
          {
            id: crypto.randomUUID(),
            full_name: session.name,
            email: normalizedEmail,
            phone: phoneResult.formatted,
          },
        ]);

      if (insertError && insertError.code === '22P02') {
        const retry = await supabase
          .from(supabaseConfig.profilesTable)
          .insert([
            {
              full_name: session.name,
              email: normalizedEmail,
              phone: phoneResult.formatted,
            },
          ]);
        insertError = retry.error;
      }

      if (insertError) {
        if (insertError.code === '23505') {
          const linkResult = await tryLinkExistingPhoneRow();
          if (linkResult === 'conflict') {
            sendJson(res, 409, {
              error: 'Este número de WhatsApp já está vinculado a outra conta.',
            });
            return;
          }
          if (linkResult === 'error') {
            sendJson(res, 502, {
              error: 'Não foi possível vincular seu telefone à conta Google no momento.',
            });
            return;
          }
        } else {
          console.error('[supabase] insert phone error:', {
            code: insertError.code,
            message: insertError.message,
          });
          sendJson(res, 502, {
            error: `Não foi possível concluir seu cadastro no momento (código: ${insertError.code || 'erro_db'}).`,
          });
          return;
        }
      }
    }

    const nextMarketingOptIn = marketingOptIn || Boolean(session.marketingOptIn);
    if (marketingOptIn) {
      await tryUpdateMarketingOptIn(
        { email: normalizedEmail, profileId: existingAccount.rowId },
        true,
      );
    }

    const now = Date.now();
    const updatedSession: SessionPayload = {
      ...session,
      phoneMasked: phoneResult.masked,
      marketingOptIn: nextMarketingOptIn,
      iat: now,
      exp: now + SESSION_TTL_MS,
    };
    const sessionToken = signSession(updatedSession);
    setSessionCookieHeader(req, res, sessionToken);

    sendJson(res, 200, {
      authenticated: true,
      reader: toPublicReader(updatedSession),
      token: sessionToken,
    });
  } catch (err) {
    console.error('[supabase] complete-phone unexpected error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 500, {
      error: 'Erro interno ao salvar seu telefone.',
    });
  }
}

export async function handleLogoutReader(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isCsrfValid(req)) {
    sendJson(res, 403, { error: 'Solicitação não autorizada.' });
    return;
  }

  clearSessionCookieHeader(req, res);
  sendJson(res, 200, { authenticated: false });
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function maskEmailAddress(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return 'seu e-mail';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('marketing_opt_in') && msg.includes('does not exist');
}

async function tryUpdateMarketingOptIn(
  target: { email?: string; profileId?: string },
  optIn: boolean,
): Promise<{ persisted: boolean; missingColumn: boolean }> {
  if (!supabase || !supabaseConfig) {
    return { persisted: false, missingColumn: false };
  }

  const updatePayload: Record<string, unknown> = {
    marketing_opt_in: optIn,
    ...(optIn ? {} : { unsubscribed_at: new Date().toISOString() }),
  };

  try {
    let resolvedEmail: string | undefined;
    let query = supabase.from(supabaseConfig.profilesTable).update(updatePayload);
    if (target.email) {
      resolvedEmail = target.email.trim().toLowerCase();
      query = query.eq('email', resolvedEmail);
    } else if (target.profileId) {
      query = query.eq('id', target.profileId);
    } else {
      return { persisted: false, missingColumn: false };
    }

    const { data: updatedRows, error } = await query.select('id');
    if (error) {
      if (isMissingColumnError(error)) {
        // Retry without unsubscribed_at only if that column was the missing one
        const retry = resolvedEmail
          ? await supabase
              .from(supabaseConfig.profilesTable)
              .update({ marketing_opt_in: optIn })
              .eq('email', resolvedEmail)
          : await supabase
              .from(supabaseConfig.profilesTable)
              .update({ marketing_opt_in: optIn })
              .eq('id', target.profileId as string);
        if (!retry.error) {
          return { persisted: true, missingColumn: false };
        }
        if (isMissingColumnError(retry.error)) {
          console.warn(
            '[supabase] marketing_opt_in column not found yet; preference saved in session only.',
          );
          return { persisted: false, missingColumn: true };
        }
        console.error('[supabase] update marketing_opt_in retry error:', {
          code: retry.error.code,
          message: retry.error.message,
        });
        return { persisted: false, missingColumn: false };
      }
      // Also handle case where only unsubscribed_at column is absent
      if (
        !optIn &&
        ((error.code === '42703' || error.code === 'PGRST204') ||
          (error.message || '').toLowerCase().includes('unsubscribed_at'))
      ) {
        const retry = resolvedEmail
          ? await supabase
              .from(supabaseConfig.profilesTable)
              .update({ marketing_opt_in: optIn })
              .eq('email', resolvedEmail)
          : await supabase
              .from(supabaseConfig.profilesTable)
              .update({ marketing_opt_in: optIn })
              .eq('id', target.profileId as string);
        if (!retry.error) {
          return { persisted: true, missingColumn: false };
        }
        if (isMissingColumnError(retry.error)) {
          return { persisted: false, missingColumn: true };
        }
      }
      console.error('[supabase] update marketing preference error:', {
        code: error.code,
        message: error.message,
      });
      return { persisted: false, missingColumn: false };
    }

    // Handle legacy mixed-case email rows verified strictly in JS
    if (resolvedEmail && (!Array.isArray(updatedRows) || updatedRows.length === 0)) {
      const fallback = await findExistingProfileByEmail(resolvedEmail);
      if (fallback.rowId) {
        await supabase
          .from(supabaseConfig.profilesTable)
          .update(updatePayload)
          .eq('id', fallback.rowId);
      }
    }

    return { persisted: true, missingColumn: false };
  } catch (err) {
    console.error(
      '[supabase] update marketing preference unexpected error:',
      err instanceof Error ? err.message : 'unknown',
    );
    return { persisted: false, missingColumn: false };
  }
}

export async function handleUpdatePreferences(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'PATCH' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isCsrfValid(req)) {
    sendJson(res, 403, { error: 'Solicitação não autorizada.' });
    return;
  }

  if (!allowRateLimit(req)) {
    sendJson(res, 429, {
      error: 'Muitas solicitações em sequência. Aguarde alguns minutos.',
    });
    return;
  }

  const active = extractSessionWithToken(req);
  if (!active) {
    sendJson(res, 401, { error: 'Faça login para atualizar suas preferências.' });
    return;
  }

  const body = await readJsonBody(req);
  if (typeof body.marketingOptIn !== 'boolean') {
    sendJson(res, 400, { error: 'Valor de preferência inválido.' });
    return;
  }

  const optIn = body.marketingOptIn;
  const dbResult = await tryUpdateMarketingOptIn(
    {
      email: active.session.email,
      profileId: active.session.profileId,
    },
    optIn,
  );

  const now = Date.now();
  const updatedSession: SessionPayload = {
    ...active.session,
    marketingOptIn: optIn,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const updatedToken = signSession(updatedSession);
  setSessionCookieHeader(req, res, updatedToken);

  sendJson(res, 200, {
    authenticated: true,
    reader: toPublicReader(updatedSession),
    token: updatedToken,
    persistedToDatabase: dbResult.persisted,
  });
}

export async function handleDeleteReaderAccount(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isCsrfValid(req)) {
    sendJson(res, 403, { error: 'Solicitação não autorizada.' });
    return;
  }

  if (!allowRateLimit(req)) {
    sendJson(res, 429, {
      error: 'Muitas solicitações em sequência. Aguarde alguns minutos.',
    });
    return;
  }

  const active = extractSessionWithToken(req);
  if (!active) {
    sendJson(res, 401, { error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }

  if (!supabase || !supabaseConfig) {
    sendJson(res, 503, {
      error: 'Conexão com o banco de dados não configurada no servidor.',
    });
    return;
  }

  const { session } = active;
  try {
    let deletedCount = 0;

    if (session.provider === 'google' && session.email) {
      const normalizedEmail = session.email.trim().toLowerCase();
      const { data: exactDeleted, error: exactErr } = await supabase
        .from(supabaseConfig.profilesTable)
        .delete()
        .eq('email', normalizedEmail)
        .select('email');

      if (exactErr) {
        console.error('[supabase] delete by email error:', {
          code: exactErr.code,
          message: exactErr.message,
        });
        sendJson(res, 502, {
          error: 'Não foi possível excluir seus dados no momento. Tente novamente.',
        });
        return;
      }
      deletedCount += Array.isArray(exactDeleted) ? exactDeleted.length : 0;

      // Also remove any mixed-case duplicate verified strictly in JS
      const escapedPattern = normalizedEmail.replace(/[%_\\]/g, '\\$&');
      const { data: caseRows } = await supabase
        .from(supabaseConfig.profilesTable)
        .select('id, email')
        .ilike('email', escapedPattern)
        .limit(10);

      if (Array.isArray(caseRows)) {
        for (const row of caseRows as Array<{ id?: string | number; email?: string | null }>) {
          const rowEmail = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
          if (rowEmail !== normalizedEmail) continue;
          if (typeof row.id !== 'undefined' && row.id !== null) {
            const { data: extraDel } = await supabase
              .from(supabaseConfig.profilesTable)
              .delete()
              .eq('id', row.id)
              .select('email');
            deletedCount += Array.isArray(extraDel) ? extraDel.length : 0;
          }
        }
      }
    } else if (session.profileId) {
      const { data: deletedRows, error: delErr } = await supabase
        .from(supabaseConfig.profilesTable)
        .delete()
        .eq('id', session.profileId)
        .select('id');

      if (delErr) {
        console.error('[supabase] delete by profileId error:', {
          code: delErr.code,
          message: delErr.message,
        });
        sendJson(res, 502, {
          error: 'Não foi possível excluir seus dados no momento. Tente novamente.',
        });
        return;
      }
      deletedCount += Array.isArray(deletedRows) ? deletedRows.length : 0;
    } else if (!session.phoneMasked) {
      // Session without email, profileId, or phoneMasked: clear session cleanly instead of trapping the user
      deletedCount = 0;
    } else {
      // Legacy phone-only session without stored profileId: require exact phone confirmation matching masked session phone
      const body = await readJsonBody(req);
      const parsedConfirm = normalizeAndFormatPhone(body?.confirmPhone);
      if (!parsedConfirm) {
        sendJson(res, 400, {
          code: 'CONFIRM_PHONE_REQUIRED',
          error: 'Para sua segurança, confirme seu número de WhatsApp completo para excluir seu cadastro.',
        });
        return;
      }
      if (session.phoneMasked && parsedConfirm.masked !== session.phoneMasked) {
        sendJson(res, 403, {
          code: 'CONFIRM_PHONE_MISMATCH',
          error: 'O número informado não corresponde ao telefone da sessão atual.',
        });
        return;
      }

      const { data: deletedRows, error: delErr } = await supabase
        .from(supabaseConfig.profilesTable)
        .delete()
        .eq('phone', parsedConfirm.formatted)
        .select('phone');

      if (delErr) {
        console.error('[supabase] delete by phone error:', {
          code: delErr.code,
          message: delErr.message,
        });
        sendJson(res, 502, {
          error: 'Não foi possível excluir seus dados no momento. Tente novamente.',
        });
        return;
      }
      deletedCount += Array.isArray(deletedRows) ? deletedRows.length : 0;
    }

    clearSessionCookieHeader(req, res);
    sendJson(res, 200, {
      deleted: true,
      authenticated: false,
      deletedCount,
    });
  } catch (err) {
    console.error('[supabase] delete account unexpected error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 500, {
      error: 'Erro interno ao excluir seus dados.',
    });
  }
}

async function readFormOrJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (typeof req.body === 'string') {
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const params = new URLSearchParams(req.body);
      const out: Record<string, unknown> = {};
      for (const [k, v] of params.entries()) out[k] = v;
      return out;
    }
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= 8 * 1024) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolve({});
        return;
      }
      if (contentType.includes('application/x-www-form-urlencoded')) {
        const params = new URLSearchParams(raw);
        const out: Record<string, unknown> = {};
        for (const [k, v] of params.entries()) out[k] = v;
        resolve(out);
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        const params = new URLSearchParams(raw);
        const out: Record<string, unknown> = {};
        for (const [k, v] of params.entries()) out[k] = v;
        resolve(out);
      }
    });
    req.on('error', () => resolve({}));
  });
}

function renderUnsubscribeHtml(options: {
  title: string;
  heading: string;
  message: string;
  formToken?: string;
  contactEmail: string;
  homeUrl: string;
}): string {
  const safeTitle = escapeHtml(options.title);
  const safeHeading = escapeHtml(options.heading);
  const safeMessage = escapeHtml(options.message);
  const safeContact = escapeHtml(options.contactEmail);
  const safeHome = escapeHtml(options.homeUrl);
  const formBlock = options.formToken
    ? `<form method="POST" action="/api/email/unsubscribe" style="margin-top:24px">
        <input type="hidden" name="token" value="${escapeHtml(options.formToken)}" />
        <button type="submit" style="background:#7D581B;color:#fff;border:0;border-radius:8px;padding:12px 24px;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer">Confirmar cancelamento</button>
      </form>`
    : `<p style="margin-top:24px"><a href="${safeHome}" style="display:inline-block;background:#1C1917;color:#F7F4ED;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase">Voltar para o site</a></p>`;

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:24px;background:#F7F4ED;color:#1C1917;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;box-sizing:border-box">
    <main style="width:100%;max-width:480px;background:#FBF9F5;border:1px solid #E6DECB;border-radius:14px;padding:32px;text-align:center;box-shadow:0 8px 30px rgba(28,25,23,0.06)">
      <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#7D581B">Revista Casa &amp; Design</p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-family:Georgia,serif">${safeHeading}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#57534E">${safeMessage}</p>
      ${formBlock}
      <p style="margin-top:28px;font-size:12px;color:#78716C;line-height:1.5">Dúvidas ou solicitações de privacidade (LGPD):<br /><a href="mailto:${safeContact}" style="color:#7D581B">${safeContact}</a></p>
    </main>
  </body>
</html>`;
}

function sendUnsubscribeHtml(res: ApiResponse, statusCode: number, html: string): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'",
  );
  res.end(html);
}

export async function handleEmailUnsubscribe(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  const method = (req.method || 'GET').toUpperCase();
  const wantsJson = String(req.headers.accept || '').toLowerCase().includes('application/json');
  const emailCfg = getEmailComplianceConfig();

  if (method !== 'GET' && method !== 'POST') {
    if (wantsJson) {
      sendJson(res, 405, { error: 'Método não permitido.' });
      return;
    }
    sendUnsubscribeHtml(
      res,
      405,
      renderUnsubscribeHtml({
        title: 'Método não permitido — Casa & Design',
        heading: 'Ação não permitida',
        message: 'Use o link de cancelamento recebido em seu e-mail.',
        contactEmail: emailCfg.contactEmail,
        homeUrl: `${emailCfg.unsubscribeBaseUrl}/`,
      }),
    );
    return;
  }

  if (!allowRateLimit(req)) {
    if (wantsJson) {
      sendJson(res, 429, { error: 'Muitas tentativas em sequência.' });
      return;
    }
    sendUnsubscribeHtml(
      res,
      429,
      renderUnsubscribeHtml({
        title: 'Aguarde um instante — Casa & Design',
        heading: 'Muitas tentativas',
        message: 'Aguarde alguns minutos e tente novamente pelo link do seu e-mail.',
        contactEmail: emailCfg.contactEmail,
        homeUrl: `${emailCfg.unsubscribeBaseUrl}/`,
      }),
    );
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  let rawToken = (parsedUrl.searchParams.get('token') || '').trim();
  if (!rawToken && method === 'POST') {
    const body = await readFormOrJsonBody(req);
    if (typeof body.token === 'string') {
      rawToken = body.token.trim();
    }
  }

  const verifiedEmail = rawToken ? verifyUnsubscribeToken(rawToken, SESSION_SECRET) : null;
  if (!verifiedEmail) {
    if (wantsJson) {
      sendJson(res, 400, { error: 'Link de cancelamento inválido ou expirado.' });
      return;
    }
    sendUnsubscribeHtml(
      res,
      400,
      renderUnsubscribeHtml({
        title: 'Link inválido — Casa & Design',
        heading: 'Link de cancelamento inválido',
        message:
          'Este link não pôde ser validado ou já expirou. Se preferir, gerencie suas preferências no seu perfil do site ou escreva para o nosso contato de privacidade.',
        contactEmail: emailCfg.contactEmail,
        homeUrl: `${emailCfg.unsubscribeBaseUrl}/`,
      }),
    );
    return;
  }

  const masked = maskEmailAddress(verifiedEmail);

  // GET renders a zero-JS confirmation button so email security link scanners cannot trigger an accidental opt-out
  if (method === 'GET') {
    sendUnsubscribeHtml(
      res,
      200,
      renderUnsubscribeHtml({
        title: 'Cancelar recebimento — Casa & Design',
        heading: 'Cancelar e-mails de novidades?',
        message: `Clique no botão abaixo para cancelar o envio de avisos e novidades da Revista Casa & Design para ${masked}. Sua conta de leitura continua ativa se desejar continuar lendo.`,
        formToken: rawToken,
        contactEmail: emailCfg.contactEmail,
        homeUrl: `${emailCfg.unsubscribeBaseUrl}/`,
      }),
    );
    return;
  }

  // POST executes the actual opt-out (supports both the confirmation form and RFC 8058 one-click email clients)
  await tryUpdateMarketingOptIn({ email: verifiedEmail }, false);

  if (wantsJson) {
    sendJson(res, 200, { ok: true, unsubscribed: true });
    return;
  }

  sendUnsubscribeHtml(
    res,
    200,
    renderUnsubscribeHtml({
      title: 'Cancelamento confirmado — Casa & Design',
      heading: 'Recebimento cancelado',
      message: `Confirmamos o cancelamento de e-mails de novidades para ${masked}. Você não receberá mais comunicados promocionais da Revista Casa & Design.`,
      contactEmail: emailCfg.contactEmail,
      homeUrl: `${emailCfg.unsubscribeBaseUrl}/`,
    }),
  );
}
