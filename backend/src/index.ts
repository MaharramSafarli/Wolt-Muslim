import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import { config } from './lib/config';
import { HttpError } from './lib/errors';
import { authenticate } from './middleware/auth';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { buyerRouter } from './routes/buyer';
import { courierRouter } from './routes/courier';
import { notificationsRouter } from './routes/notifications';
import { publicRouter } from './routes/public';
import { sellerRouter } from './routes/seller';
import { UPLOAD_DIR, uploadsRouter } from './routes/uploads';
import { startDispatchSweeper, updateCourierLocation } from './services/lifecycle';
import { startRealtime } from './services/realtime';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d' }));
app.use(authenticate);

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/auth', authRouter);
app.use('/', publicRouter);
app.use('/', buyerRouter);
app.use('/seller', sellerRouter);
app.use('/courier', courierRouter);
app.use('/admin', adminRouter);
app.use('/notifications', notificationsRouter);
app.use('/uploads', uploadsRouter);

app.use((_req, res) => res.status(404).json({ error: 'Tapılmadı' }));
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  const code = (err as { code?: string })?.code;
  if (code === 'P2025') return res.status(404).json({ error: 'Tapılmadı' });
  console.error(err);
  res.status(500).json({ error: 'Server xətası' });
});

const server = http.createServer(app);
startRealtime(server, (userId, data) => {
  updateCourierLocation(userId, data).catch((e) => console.error('location update failed', e));
});
startDispatchSweeper();

server.listen(config.port, () => console.log(`API listening on :${config.port}`));
