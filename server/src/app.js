import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/environment.js';
import { sendSuccess } from './utils/ApiResponse.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import authRoutes from './routes/auth.routes.js';
import supplierRoutes from './routes/supplier.routes.js';
import purchaseOrderRoutes from './routes/purchaseOrder.routes.js';
import deliveryRoutes from './routes/delivery.routes.js';
import invoiceRoutes from './routes/invoice.routes.js';
import activityRoutes from './routes/activity.routes.js';
import discrepancyRoutes from './routes/discrepancy.routes.js';
import reconciliationRoutes from './routes/reconciliation.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

const app = express();

app.set('trust proxy', env.nodeEnv === 'production' ? 1 : false);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.clientUrl,
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
});
app.use('/api/v1', apiLimiter);

app.get('/api/v1/health', (req, res) => {
  sendSuccess(res, { message: 'RECON API is running', data: { status: 'ok' } });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/purchase-orders', purchaseOrderRoutes);
app.use('/api/v1/deliveries', deliveryRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/activity', activityRoutes);
app.use('/api/v1/discrepancies', discrepancyRoutes);
app.use('/api/v1/reconciliation', reconciliationRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
