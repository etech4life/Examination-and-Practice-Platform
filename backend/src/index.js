import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { setupSwagger } from './config/swagger.js';
import { ApiError } from './utils/errors.js';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import examRoutes from './routes/exams.js';
import aiRoutes from './routes/ai.js';
import analyticsRoutes from './routes/analytics.js';
import pastPaperRoutes from './routes/pastPapers.js';
import credentialRoutes from './routes/credentials.js';
import literacyRoutes from './routes/literacy.js';
import landingRoutes from './routes/landing.js';
import staffRoutes from './routes/staff.js';
import platformRoutes from './routes/platform.js';
import platformAdminRoutes from './routes/platformAdmin.js';
import { sweepExpiredSessions } from './services/sessionService.js';
import { loadSettings } from './services/settingsService.js';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
// Built frontend (frontend/dist) is served by this API in production.
const clientDist = path.resolve(here, '../../frontend/dist');

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Camera checks run MediaPipe's WebAssembly engine, served from this site.
        'script-src': ["'self'", "'wasm-unsafe-eval'"],
      },
    },
  })
);
const allowedOrigins = env.clientOrigin
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    // Browsers send Origin on same-origin POSTs too. When this server hosts the
    // built SPA (or Swagger UI), its own origin must always be accepted, even
    // if CLIENT_ORIGIN was not updated for the deployment URL.
    const selfOrigin = `${req.protocol}://${req.get('host')}`;
    if (!origin || origin === selfOrigin || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true });
    }
    return callback(new ApiError(403, `Origin ${origin} is not allowed by CORS.`));
  })
);
// Paper uploads (Word/PDF up to 5 MB, sent as base64) need a larger body.
app.use('/api/staff/papers/extract-text', express.json({ limit: '8mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 800,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down.' },
  })
);

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  // 503 when the database is down so platform health checks (Render, Docker,
  // load balancers) can detect it; the body is unchanged.
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    database: connected ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
    environment: env.nodeEnv,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/past-papers', pastPaperRoutes);
app.use('/api/credentials', credentialRoutes);
app.use('/api/literacy', literacyRoutes);
app.use('/api/landing', landingRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/platform-admin', platformAdminRoutes);
app.use('/api', platformRoutes);

setupSwagger(app);

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// Serve the production client bundle when it has been built. Vite handles the
// same assets during local development on port 3000.
if (existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      index: false,
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  if (error instanceof ApiError) {
    return res.status(error.status).json({
      message: error.message,
      ...(error.details ? { code: error.details.code, details: error.details } : {}),
    });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ message: 'A conflicting record already exists.' });
  }

  if (error?.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation failed.',
      details: Object.values(error.errors || {}).map((entry) => entry.message),
    });
  }

  if (error?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier supplied.' });
  }

  if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      message: error.message || 'Request could not be processed.',
      ...(error.details ? { details: error.details } : {}),
    });
  }

  console.error('[api] unhandled error:', error);
  return res.status(500).json({ message: 'An unexpected server error occurred.' });
});

let sweeper;

async function start() {
  await connectDatabase();
  await loadSettings();
  sweeper = setInterval(sweepExpiredSessions, 15000);
  if (typeof sweeper.unref === 'function') sweeper.unref();

  const server = app.listen(env.port, () => {
    console.log(`[api] ${env.brand.name} API listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[api] ${signal} received. Shutting down...`);
    clearInterval(sweeper);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('[api] failed to start:', error.message);
  process.exit(1);
});

export default app;
