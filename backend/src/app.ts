import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import logsRoutes from './routes/logs.routes';
import analysisRoutes from './routes/analysis.routes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(morgan('combined'));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'logpulse' });
});

app.use('/api/logs', logsRoutes);
app.use('/api/analysis', analysisRoutes);

app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Internal Server Error';
    const status = 500;
    res.status(status).json({ error: message });
  }
);

export default app;
