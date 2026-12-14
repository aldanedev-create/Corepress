import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import hpp from 'hpp';
import morgan from 'morgan';

import authRoutes from './routes/auth.routes';
import postRoutes from './routes/post.routes';
import pageRoutes from './routes/page.routes';
import mediaRoutes from './routes/media.routes';
import categoryRoutes from './routes/category.routes';
import settingRoutes from './routes/setting.routes';
import seoRoutes from './routes/seo.routes';
import userRoutes from './routes/user.routes';
import { health, stats } from './controllers/health.controller';
import { errorHandler, notFoundHandler, requestLogger } from './middleware/error';
import { apiLimiter, csrfOriginCheck, isAllowedOrigin } from './middleware/security';
import { env } from './config/env';
import { asyncHandler } from './utils/asyncHandler';
import { authenticate } from './middleware/auth';
import { authorize } from './middleware/role';

export function createApp(): Express {
  const app = express();

  // Vercel terminates TLS in front of the function.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          // No 'unsafe-eval': nothing in this API evaluates strings as code.
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", ...env.corsOrigins],
          fontSrc: ["'self'", 'https:', 'data:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      hsts: env.isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(new Error(`Origin ${origin} is not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
      exposedHeaders: ['X-Total-Count'],
      maxAge: 600,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(hpp());
  app.use(compression());

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }
  app.use(requestLogger);

  // Cookie auth + cross-site cookies require this origin check on writes.
  app.use(csrfOriginCheck);

  app.get('/api/health', asyncHandler(health));
  app.get('/api/stats', authenticate, authorize(['author']), asyncHandler(stats));

  app.use('/api', apiLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/pages', pageRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/settings', settingRoutes);
  app.use('/api/seo', seoRoutes);
  app.use('/api/users', userRoutes);

  app.get('/api', (_req, res) => {
    res.json({
      success: true,
      message: 'CorePress API',
      data: { version: '1.0.0', health: '/api/health' },
      timestamp: new Date().toISOString(),
      statusCode: 200,
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
export default app;
