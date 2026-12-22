import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dashboardRouter from './routes/dashboard.js';
import sprintsRouter from './routes/sprints.js';
import repositoriesRouter from './routes/repositories.js';
import ragRouter from './routes/rag.js';
import webhooksRouter from './routes/webhooks.js';
import settingsRouter from './routes/settings.js';

export interface HttpError extends Error {
  status?: number;
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    }),
  );
  app.post('/api/webhooks/github', express.raw({ type: 'application/json', limit: '5mb' }));
  app.use(express.json());

  app.get('/healthz', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'planner-backend',
      uptime: Number(process.uptime().toFixed(2)),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/sprints', sprintsRouter);
  app.use('/api/repositories', repositoriesRouter);
  app.use('/api/rag', ragRouter);
  app.use('/api/webhooks', webhooksRouter);
  app.use('/api/settings', settingsRouter);

  app.use((req, _res, next) => {
    const err: HttpError = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
    err.status = 404;
    next(err);
  });

  // Express 5 4-argument global error handler (handles native async rejections automatically)
  app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    const message = status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

    res.status(status).json({
      error: message,
      status,
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}
