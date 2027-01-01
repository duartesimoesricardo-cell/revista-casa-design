# Auditoria Técnica, Segurança e Conformidade — Pendências (`Casa & Design`)

Data da revisão: 26/12/2026  
Escopo: repositório completo (`src/`, `server/`, `api/`, `server.ts`, `index.html`, `vercel.json`, `package.json`, `.env.example`, `bun.lock`).  
*Aviso: este documento é uma revisão técnica de produto, segurança e textos base — não substitui aconselhamento jurídico formal.*

---

## 1. O que foi encontrado (Diagnóstico exato)

| Item / Problema | Severidade | Onde está | Status |
|---|---|---|---|
| **Política de Privacidade e Cookies incompleta frente às integrações reais**: não listava Google OAuth 2.0, Google Fonts, Google Analytics 4 (`G-RBHP2H96KJ`), provedor de hospedagem/CDN, o cookie temporário `oauth_state_nonce`, nem transferência internacional de dados (Art. 33 da LGPD). | Alta | `src/components/LegalModal.tsx` (abas `privacy` e `cookies`) | `Resolvido` |
| **Placeholders legais em branco**: razão social, CNPJ, endereço completo e nome do Encarregado/DPO ainda não estão preenchidos nos textos legais. | Alta | `src/components/LegalModal.tsx` (abas `privacy` e `rights`) | `Parcial` |
| **Revogação incompleta do Google Analytics 4**: ao carregar o GA4, o default era `analytics_storage: 'granted'`, e ao revogar o consentimento o código não definia `ga-disable-<ID>` nem apagava cookies `_ga` / `_ga_*` já gravados. | Média | `src/utils/analytics.ts` | `Resolvido` |
| **Ausência de botão direto "Apenas Essenciais" no modal de Cookies**: existiam apenas "Salvar Preferências" e "Aceitar Todos os Cookies" dentro da aba de Cookies. | Média | `src/components/LegalModal.tsx` (aba `cookies`) | `Resolvido` |
| **Consentimento agrupado (leitura + marketing)**: o checkbox obrigatório de acesso às edições também vinculava o leitor a receber novidades, em vez de oferecer opt-in livre e separado. | Média | `src/components/AuthModal.tsx` e `server/readersService.ts` | `Resolvido` |
| **Preferência `marketingOptIn` e evidência de consentimento não persistidas no banco**: hoje `marketingOptIn` é validado e guardado apenas na sessão assinada (`cd_reader_session`), pois a tabela `profiles` do Supabase ainda não possui colunas como `marketing_opt_in`, `consent_accepted_at` ou `consent_version`. | Média | `server/readersService.ts` (`handleIdentifyReader`, `handleCompleteReaderPhone`) | `Parcial` |
| **Termos de Uso e aba Direitos sem cláusula explícita de colaborações (UGC) nem procedimento *Notice-and-Takedown***: não havia procedimento estruturado nem botão de denúncia/remoção por direitos autorais ou de imagem. *(Observação: o site não possui upload público nem comentários abertos.)* | Média | `src/components/LegalModal.tsx` (abas `terms` e `rights`) | `Resolvido` |
| **Carregamento externo de Google Fonts no `<head>`**: `JetBrains Mono`, `Montserrat`, `Playfair Display` e `Plus Jakarta Sans` são carregados de `fonts.googleapis.com` / `fonts.gstatic.com` no carregamento inicial (expondo o IP do visitante ao Google antes do aceite de cookies). `@fontsource/montserrat` já está instalado, mas as demais fontes ainda não foram hospedadas localmente. | Baixa | `index.html` (linhas 19–24) | `Parcial` |
| **Ausência de módulo/padrão para futuros e-mails transacionais e de marketing**: não existe provedor de envio (Resend, SendGrid, SES, Nodemailer, filas ou templates) ativo no app hoje; faltava uma estrutura separando categorias e preparando `List-Unsubscribe` e rodapé legal. | Baixa | `server/emailCompliance.ts` (criado); rota `/api/email/unsubscribe` ainda não necessária/implementada | `Parcial` |
| **Falta de aviso preventivo para futuras assinaturas pagas**: o site é hoje 100% gratuito (sem Stripe, Mercado Pago, Pagar.me ou checkout online), mas a aba de Reembolso não deixava explícitos os requisitos pré-pagamento caso planos pagos sejam lançados no futuro. | Baixa | `src/components/LegalModal.tsx` (aba `refund`) | `Resolvido` |
| **Validação básica de nome e telefone permite dados fictícios óbvios**: o formulário alternativo "ou com nome e telefone" aceita entradas como `xxxxx xxx` e `(19) 99991-9191`, pois bloqueia apenas dígitos todos iguais e caracteres de controle/`<>`. | Baixa | `src/utils/phoneMask.ts` e `server/readersService.ts` (`sanitizeFullName`, `normalizeAndFormatPhone`) | `Não resolvido` |

### Verificações que passaram sem problemas
- **Segredos e chaves**: `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_CLIENT_SECRET` e a assinatura de sessão ficam exclusivamente no servidor (`process.env`), nunca em `VITE_*` ou código do navegador.
- **Consultas ao Supabase**: uso exclusivo do SDK parametrizado (`.eq()`, `.ilike()` com escape de curingas e checagem exata em JS); sem SQL concatenado.
- **OAuth Google**: PKCE `S256`, `state` assinado de uso único vinculado ao cookie `oauth_state_nonce`, sanitização de avatar para `https://` e `postMessage` restrito a `window.location.origin`.
- **Rotas protegidas e CSRF**: `POST /api/readers/complete-phone` exige sessão Google verificada; rotas `POST` validam `Origin`/`X-Requested-With` e aplicam limite de tentativas.
- **CSP (Content Security Policy)**: restrita a `'self'`, Google Analytics (pós-consentimento), Google Fonts e avatares `lh3.googleusercontent.com` em `vercel.json` e `server/readersService.ts`.
- **Dependências (`bun audit`)**: **0 vulnerabilidades** encontradas em 283 pacotes.
- **Uploads / UGC / Pagamentos / E-mails ativos**: confirmado que o projeto **não** possui upload público de mídia, área de comentários, gateway de pagamento, assinaturas pagas nem envio automático de e-mails atualmente.

### O que não foi possível verificar
- **Painel do Supabase**: políticas de RLS (Row Level Security), chaves/constraints reais (ex.: `UNIQUE` em `phone` ou `email`), colunas existentes além de `full_name`, `email` e `phone` e backups da tabela `profiles`.
- **Google Cloud Console**: status da tela de consentimento OAuth (Modo de Teste vs. Produção), escopos aprovados e lista exata de **URIs de redirecionamento autorizados** para cada domínio (AI Studio Dev, AI Studio Publicado e domínio final na Vercel).
- **Painel da Vercel**: variáveis de ambiente efetivamente cadastradas em Produção/Preview (`APP_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), domínio principal (`www.` vs. sem `www.`) e branch ativa de deploy.
- **Painel do Google Analytics 4 (`G-RBHP2H96KJ`)**: retenção de dados configurada, desativação de Google Signals no painel e vinculação com Google Ads.
- **DNS e provedor de e-mail do domínio `revistacasaedesign.com.br`**: registros SPF, DKIM e DMARC e eventual conta de disparo configurada fora deste repositório.

---

## 2. O que vocês já resolveram

- **`src/utils/analytics.ts`** *(modificado)*: Consent Mode v2 alterado para `denied` por padrão antes do aceite, sinais publicitários desativados, flag `ga-disable-<ID>` + limpeza automática dos cookies `_ga`, `_gid`, `_ga_*` e `_gat*` ao revogar, e suporte a `VITE_GA_MEASUREMENT_ID`.
- **`src/components/CookieBanner.tsx`** *(modificado)*: texto atualizado informando explicitamente que o Google Analytics permanece bloqueado até autorização do leitor.
- **`src/components/LegalModal.tsx`** *(modificado)*:
  - **Privacidade**: operadores reais (Supabase, Google LLC, hospedagem/CDN), transferência internacional (Art. 33 LGPD), finalidade/base legal e placeholders de controlador/CNPJ/endereço/DPO.
  - **Cookies**: listagem exata (`cd_reader_session`, `oauth_state_nonce`, `casa_design_cookie_consent_v1`, `_ga`/`_ga_*`), menção a Google Fonts e botão **Apenas Essenciais** com igual destaque.
  - **Termos de Uso**: cláusula de colaborações/UGC enviados por canais oficiais e procedimento *Notice-and-Takedown* com link `mailto:` pré-preenchido e placeholder de prazo.
  - **Reembolso**: aviso preventivo com requisitos obrigatórios caso futuras assinaturas digitais pagas sejam criadas.
  - **Direitos e Acessibilidade**: botão **"Denunciar conteúdo ou solicitar remoção"** (`mailto:` estruturado) e placeholders institucionais.
- **`src/components/AuthModal.tsx`** *(modificado)*: consentimento obrigatório (Privacidade/Termos) separado do opt-in opcional de novidades (`marketingOptIn`, desmarcado por padrão) tanto na etapa Google/WhatsApp quanto no formulário manual; botão renomeado para **"Liberar Leitura"**.
- **`server/readersService.ts`** *(modificado)*: leitura e validação estrita de `marketingOptIn` como booleano na sessão assinada, mantendo compatibilidade total com a tabela atual do Supabase.
- **`src/components/Footer.tsx`** *(modificado)*: suporte às variáveis opcionais `VITE_COMPANY_LEGAL_NAME` e `VITE_COMPANY_ADDRESS` mantendo os textos atuais como padrão.
- **`server/emailCompliance.ts`** *(criado)*: utilitário pronto para futuros envios de e-mail separando `'transactional'` e `'marketing'`, gerando token HMAC de descadastro, cabeçalhos RFC 8058 (`List-Unsubscribe` / `List-Unsubscribe-Post`) e rodapé legal configurável via ambiente.
- **`.env.example`** *(modificado)*: documentadas as variáveis opcionais de analytics, identificação institucional e e-mail futuro.

---

## 3. O que VOCÊ (dono do projeto) precisa fazer manualmente agora

### Configurações técnicas / externas
- [ ] Subir no GitHub/Vercel os arquivos atualizados: `src/utils/analytics.ts`, `src/components/CookieBanner.tsx`, `src/components/LegalModal.tsx`, `src/components/AuthModal.tsx`, `src/components/Footer.tsx`, `server/readersService.ts`, `server/emailCompliance.ts` e `.env.example` (e clicar em **republicar** no AI Studio se for usar o link publicado).
- [ ] Confirmar na **Vercel** (Settings → Environment Variables) que `APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estão preenchidas em **Production** (usando a chave secreta/service role no servidor, nunca a chave pública).
- [ ] Definir opcionalmente na Vercel: `VITE_COMPANY_LEGAL_NAME`, `VITE_COMPANY_ADDRESS` e (se trocar de propriedade GA4) `VITE_GA_MEASUREMENT_ID`.
- [ ] Conferir no **Google Cloud Console** (Credenciais → OAuth 2.0) se todos os URIs `/auth/callback` ativos estão cadastrados exatamente iguais (`ais-dev`, `ais-pre` e o domínio principal na Vercel, com ou sem `www.` e sem barra no final) e se a tela de consentimento está em **Produção** para qualquer conta Gmail entrar.
- [ ] Conferir no **Supabase** as políticas de RLS da tabela `profiles` e confirmar se deseja criar colunas para registrar prova de consentimento (`marketing_opt_in boolean`, `consent_accepted_at timestamptz`, `consent_version text`) — depois disso, posso ligar o salvamento automático dessas colunas.
- [ ] Conferir no **Google Analytics 4 (`G-RBHP2H96KJ`)** a retenção de dados e garantir que **Google Signals** / personalização de anúncios estejam desativados no painel.
- [ ] *(Somente se ativar envio de e-mails no futuro)* Configurar SPF, DKIM e DMARC no DNS do domínio `revistacasaedesign.com.br`, definir `COMPANY_LEGAL_NAME`, `COMPANY_CNPJ`, `COMPANY_ADDRESS`, `EMAIL_CONTACT`, `UNSUBSCRIBE_BASE_URL`, `EMAIL_FROM_TRANSACTIONAL` e `EMAIL_FROM_MARKETING`, e criar a rota `/api/email/unsubscribe` usando `server/emailCompliance.ts`.
- [ ] *(Opcional — privacidade estrita)* Hospedar localmente `Playfair Display`, `Plus Jakarta Sans` e `JetBrains Mono` (como já é feito com `Montserrat`) para eliminar requisições externas ao Google Fonts antes do aceite de cookies.

### Decisões de produto / negócio
- [ ] Definir e informar os dados oficiais da empresa: **razão social**, **CNPJ** (ou nome do responsável editorial, se pessoa física), **endereço físico completo** e **nome do Encarregado/DPO** para substituir os colchetes em `src/components/LegalModal.tsx`.
- [ ] Definir o **prazo oficial de resposta** para solicitações LGPD e denúncias de direitos autorais / remoção de imagem (`[INSERIR PRAZO]` em `LegalModal.tsx`).
- [ ] Decidir se o formulário manual **"ou com nome e telefone"** deve continuar aberto (e se quer apertar a validação contra `xxxxx xxx` / números inventados) ou se o login com Google deve ser obrigatório.
- [ ] Decidir se e-mails/WhatsApp de novas edições serão realmente disparados para quem marcar o novo checkbox opcional (`marketingOptIn`) e qual será o canal oficial de descadastro/atendimento.

### Revisão jurídica obrigatória
- [ ] Validar com advogado a **Política de Privacidade** (`src/components/LegalModal.tsx` → aba `privacy`), incluindo bases legais (LGPD), prazo de retenção e transferência internacional (Google, Supabase, Vercel).
- [ ] Validar a **Política de Cookies** (aba `cookies`) e o banner de consentimento conforme as orientações da ANPD.
- [ ] Aprovar os **Termos de Uso** (aba `terms`), especialmente a extensão da licença de uso editorial sobre fotos/textos enviados por arquitetos, marcas e leitores (`[REVISÃO JURÍDICA]`) e o procedimento *Notice-and-Takedown*.
- [ ] Aprovar a **Política de Reembolso** (aba `refund`), especialmente regras de cancelamento/multa para contratos de anúncios e publieditoriais (`[REVISÃO JURÍDICA]`).
- [ ] Revisar os textos de rodapé e descadastro em `server/emailCompliance.ts` antes de disparar qualquer campanha de e-mail.

---

## 4. Ordem de prioridade (antes de colocar no ar)

1. **Bloqueante para lançamento público:** preencher os campos `[RAZÃO SOCIAL]`, `[CNPJ]`, `[ENDEREÇO COMPLETO]`, `[NOME DO ENCARREGADO/DPO]` e `[INSERIR PRAZO]` em `LegalModal.tsx`, concluir a revisão jurídica rápida dos Termos/Privacidade, publicar os arquivos atualizados na Vercel e validar Google OAuth em **Produção** + variáveis do Supabase/RLS.
2. **Logo após o lançamento (melhoria contínua):** adicionar as colunas de auditoria de consentimento (`marketing_opt_in`, `consent_accepted_at`, `consent_version`) no Supabase, revisar a validação anti-dados-fictícios no formulário manual e confirmar os ajustes no painel do GA4.
3. **Somente se/quando novos recursos forem criados:** hospedar localmente as demais fontes do Google Fonts, ativar a rota `/api/email/unsubscribe` + DNS (SPF/DKIM/DMARC) antes de disparar campanhas de e-mail e implementar aviso pré-pagamento + cancelamento self-service antes de lançar qualquer assinatura paga.
