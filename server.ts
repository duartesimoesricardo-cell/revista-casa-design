import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  applySecurityHeaders,
  handleAuthStatus,
  handleCompleteReaderPhone,
  handleDeleteReaderAccount,
  handleEmailUnsubscribe,
  handleGetSession,
  handleGoogleAuthCallback,
  handleGoogleAuthUrl,
  handleHealth,
  handleIdentifyReader,
  handleLogoutReader,
  handleUpdatePreferences,
} from './server/readersService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: false, limit: '8kb' }));

  // Block sensitive config/dotfile paths and non-media uploaded source files explicitly
  app.use((req, res, next) => {
    const lower = req.path.toLowerCase();
    if (
      lower.includes('..') ||
      lower.startsWith('/.env') ||
      lower.startsWith('/.git') ||
      lower.includes('supabase-config') ||
      lower === '/server.ts' ||
      lower.startsWith('/server/') ||
      lower.startsWith('/api/') && /\.(ts|js)$/i.test(lower) ||
      lower === '/package.json' ||
      lower === '/vercel.json' ||
      (lower.startsWith('/assets/aistudio/') && /\.(js|ts|html|json|env)$/i.test(lower))
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  app.use((_req, res, next) => {
    applySecurityHeaders(res, isProduction);
    next();
  });

  app.get('/api/health', (req, res) => {
    void handleHealth(req, res);
  });

  app.get('/api/readers/session', (req, res) => {
    void handleGetSession(req, res);
  });

  app.post('/api/readers/identify', (req, res) => {
    void handleIdentifyReader(req, res);
  });

  app.post('/api/readers/complete-phone', (req, res) => {
    void handleCompleteReaderPhone(req, res);
  });

  app.post('/api/readers/logout', (req, res) => {
    void handleLogoutReader(req, res);
  });

  app.patch('/api/readers/preferences', (req, res) => {
    void handleUpdatePreferences(req, res);
  });

  app.delete('/api/readers/me', (req, res) => {
    void handleDeleteReaderAccount(req, res);
  });

  app.get('/api/email/unsubscribe', (req, res) => {
    void handleEmailUnsubscribe(req, res);
  });

  app.post('/api/email/unsubscribe', (req, res) => {
    void handleEmailUnsubscribe(req, res);
  });

  app.get('/api/auth/google/url', (req, res) => {
    void handleGoogleAuthUrl(req, res);
  });

  app.get(['/auth/callback', '/auth/callback/'], (req, res) => {
    void handleGoogleAuthCallback(req, res);
  });

  app.get('/api/auth/status', (req, res) => {
    void handleAuthStatus(req, res);
  });

  app.post('/api/auth/logout', (req, res) => {
    void handleLogoutReader(req, res);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny' }));
    app.get('*', (req, res) => {
      const normalized = (req.path || '/').replace(/\/+$/, '');
      if (normalized && !normalized.includes('..') && !normalized.startsWith('/api/')) {
        const candidate = path.resolve(distDir, `.${normalized}`, 'index.html');
        if (candidate.startsWith(distDir + path.sep)) {
          res.sendFile(candidate, (err) => {
            if (err) {
              res.sendFile(path.join(distDir, 'index.html'));
            }
          });
          return;
        }
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Casa & Design server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
