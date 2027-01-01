import crypto from 'node:crypto';

export type EmailCategory = 'transactional' | 'marketing';

export interface EmailComplianceConfig {
  companyLegalName: string;
  companyCnpj: string;
  companyAddress: string;
  contactEmail: string;
  unsubscribeBaseUrl: string;
  fromTransactional: string;
  fromMarketing: string;
}

function cleanEnv(value: string | undefined): string {
  return (value || '').trim().replace(/^["']|["']$/g, '').trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getEmailComplianceConfig(): EmailComplianceConfig {
  const baseUrl =
    cleanEnv(process.env.UNSUBSCRIBE_BASE_URL) ||
    cleanEnv(process.env.APP_URL) ||
    'https://revistacasaedesign.com.br';

  return {
    companyLegalName: cleanEnv(process.env.COMPANY_LEGAL_NAME) || 'Revista Casa & Design',
    companyCnpj: cleanEnv(process.env.COMPANY_CNPJ) || '[INSERIR CNPJ]',
    companyAddress:
      cleanEnv(process.env.COMPANY_ADDRESS) ||
      '[INSERIR ENDEREÇO COMPLETO — Pelotas / RS, Brasil]',
    contactEmail: cleanEnv(process.env.EMAIL_CONTACT) || 'comercial@revistacasaedesign.com.br',
    unsubscribeBaseUrl: baseUrl.replace(/\/+$/, ''),
    fromTransactional:
      cleanEnv(process.env.EMAIL_FROM_TRANSACTIONAL) ||
      'Revista Casa & Design <nao-responda@revistacasaedesign.com.br>',
    fromMarketing:
      cleanEnv(process.env.EMAIL_FROM_MARKETING) ||
      'Edições Casa & Design <edicoes@revistacasaedesign.com.br>',
  };
}

export function signUnsubscribeToken(recipientEmail: string, secret: string): string {
  const normalized = recipientEmail.trim().toLowerCase();
  const payload = Buffer.from(
    JSON.stringify({ email: normalized, iat: Date.now() }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;

  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: unknown;
    };
    return typeof parsed.email === 'string' && parsed.email.includes('@')
      ? parsed.email.trim().toLowerCase()
      : null;
  } catch {
    return null;
  }
}

export function buildCompliantEmailMetadata(options: {
  category: EmailCategory;
  recipientEmail: string;
  subject: string;
  unsubscribeSecret?: string;
}): {
  from: string;
  subject: string;
  headers: Record<string, string>;
  footerText: string;
  footerHtml: string;
  unsubscribeUrl?: string;
} {
  const cfg = getEmailComplianceConfig();
  const cleanSubject = options.subject.replace(/[\r\n]+/g, ' ').trim();
  const from = options.category === 'marketing' ? cfg.fromMarketing : cfg.fromTransactional;

  const headers: Record<string, string> = {};
  let unsubscribeUrl: string | undefined;

  if (options.category === 'marketing') {
    const explicitSecret = cleanEnv(process.env.SESSION_SECRET);
    const privateSeed = [
      cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
      cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
    ]
      .filter(Boolean)
      .join('|');
    const derivedSecret = privateSeed
      ? crypto
          .createHmac('sha256', privateSeed)
          .update('casa-design-session-secret-v1')
          .digest('hex')
      : '';
    const secret =
      options.unsubscribeSecret ||
      (explicitSecret.length >= 32 ? explicitSecret : derivedSecret);
    if (!secret) {
      throw new Error('UNSUBSCRIBE_SECRET_REQUIRED_FOR_MARKETING_EMAIL');
    }
    const token = signUnsubscribeToken(options.recipientEmail, secret);
    unsubscribeUrl = `${cfg.unsubscribeBaseUrl}/api/email/unsubscribe?token=${encodeURIComponent(token)}`;

    // RFC 8058 one-click unsubscribe headers for marketing campaigns
    headers['List-Unsubscribe'] = `<${unsubscribeUrl}>, <mailto:${cfg.contactEmail}?subject=Descadastrar>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  const identificationLine = `${cfg.companyLegalName} · CNPJ: ${cfg.companyCnpj} · ${cfg.companyAddress}`;
  const footerText =
    options.category === 'marketing' && unsubscribeUrl
      ? [
          '',
          '---',
          'Você recebeu este aviso porque optou por receber novidades da Casa & Design.',
          `Cancelar recebimento: ${unsubscribeUrl}`,
          `Dúvidas ou privacidade: ${cfg.contactEmail}`,
          identificationLine,
        ].join('\n')
      : [
          '',
          '---',
          'Este é um e-mail transacional referente ao seu acesso ou solicitação.',
          `Atendimento: ${cfg.contactEmail}`,
          identificationLine,
        ].join('\n');

  const safeIdLine = escapeHtml(identificationLine);
  const safeContact = escapeHtml(cfg.contactEmail);
  const safeUnsub = unsubscribeUrl ? escapeHtml(unsubscribeUrl) : '';

  const footerHtml =
    options.category === 'marketing' && safeUnsub
      ? `<hr style="border:none;border-top:1px solid #E6DECB;margin:24px 0" /><p style="font-size:12px;color:#57534E;line-height:1.5;margin:0">Você recebeu este e-mail porque autorizou o envio de avisos de novas edições.<br /><a href="${safeUnsub}" style="color:#7D581B;font-weight:600">Cancelar recebimento (descadastrar)</a> · Contato: <a href="mailto:${safeContact}" style="color:#7D581B">${safeContact}</a><br />${safeIdLine}</p>`
      : `<hr style="border:none;border-top:1px solid #E6DECB;margin:24px 0" /><p style="font-size:12px;color:#57534E;line-height:1.5;margin:0">Este é um e-mail transacional referente ao seu acesso ou solicitação.<br />Atendimento: <a href="mailto:${safeContact}" style="color:#7D581B">${safeContact}</a><br />${safeIdLine}</p>`;

  return {
    from,
    subject: cleanSubject,
    headers,
    footerText,
    footerHtml,
    ...(unsubscribeUrl ? { unsubscribeUrl } : {}),
  };
}
