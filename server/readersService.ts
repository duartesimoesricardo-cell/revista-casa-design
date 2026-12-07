import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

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

const SESSION_SECRET =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : null) || crypto.randomBytes(32).toString('hex');

const SESSION_COOKIE_NAME = 'cd_reader_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000);

interface SessionPayload {
  sid: string;
  name: string;
  phoneMasked: string;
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
        "img-src 'self' data: blob: https://www.google-analytics.com",
        "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com",
        "worker-src 'self' blob:",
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
      typeof decoded.phoneMasked !== 'string' ||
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

function extractSession(req: ApiRequest): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = verifySession(bearerToken);
    if (verified) return verified;
  }
  const cookies = parseCookies(req);
  return verifySession(cookies[SESSION_COOKIE_NAME]);
}

function isSecureRequest(req: ApiRequest): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure || req.protocol === 'https');
}

function setSessionCookieHeader(req: ApiRequest, res: ApiResponse, token: string): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SEC}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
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
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isCsrfValid(req: ApiRequest): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || '';
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader).split(',')[0].trim();

  if (typeof origin === 'string' && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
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

export async function handleHealth(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  sendJson(res, 200, {
    ok: true,
    supabaseConfigured: Boolean(supabase),
  });
}

export async function handleGetSession(req: ApiRequest, res: ApiResponse): Promise<void> {
  applySecurityHeaders(res, false);
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  const session = extractSession(req);
  if (!session) {
    sendJson(res, 200, { authenticated: false, reader: null });
    return;
  }
  sendJson(res, 200, {
    authenticated: true,
    reader: {
      fullName: session.name,
      phoneMasked: session.phoneMasked,
    },
  });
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
  const phoneResult = normalizeAndFormatPhone(body?.phone);
  const consentAccepted = body?.consentAccepted === true;

  if (!fullName) {
    sendJson(res, 400, { error: 'Informe um nome completo válido (2 a 120 caracteres).' });
    return;
  }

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
    let { error: insertError } = await supabase
      .from(supabaseConfig.profilesTable)
      .insert([{ id: crypto.randomUUID(), full_name: fullName, phone: phoneResult.formatted }]);

    // If profiles.id uses an integer/serial or auto-generated default, retry without explicit id
    if (insertError && insertError.code === '22P02') {
      const retry = await supabase
        .from(supabaseConfig.profilesTable)
        .insert([{ full_name: fullName, phone: phoneResult.formatted }]);
      insertError = retry.error;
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
      }

      sendJson(res, isAuthError ? 503 : 502, {
        error: userMessage,
      });
      return;
    }

    const now = Date.now();
    const sessionPayload: SessionPayload = {
      sid: crypto.randomUUID(),
      name: fullName,
      phoneMasked: phoneResult.masked,
      iat: now,
      exp: now + SESSION_TTL_MS,
    };
    const sessionToken = signSession(sessionPayload);
    setSessionCookieHeader(req, res, sessionToken);

    sendJson(res, 200, {
      authenticated: true,
      reader: {
        fullName,
        phoneMasked: phoneResult.masked,
      },
      token: sessionToken,
    });
  } catch (err) {
    console.error('[supabase] unexpected error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 500, {
      error: 'Erro interno ao processar a identificação.',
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
