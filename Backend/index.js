import 'dotenv/config';
import express from "express";
import cors from "cors";
import multer from "multer";
import configDb from "./config/db.js";
import { UPLOAD_DIR } from "./app/utils/files.js";
import userRoutes from "./app/routes/userRoutes.js";
import propertyRoutes from "./app/routes/propertyRoutes.js";
import articleRoutes from "./app/routes/articleRoutes.js";
import auctionRoutes from "./app/routes/auctionRoutes.js";
import bidderRoutes from "./app/routes/bidderRoutes.js";
import paymentRoutes from "./app/routes/paymentRoutes.js";
import imageRoutes from "./app/routes/imageRoutes.js";
import devRoutes from "./app/dev/devRoutes.js";
import { devModeEnabled } from "./app/utils/devMode.js";

const REQUIRED_ENV = ['DB_URL', 'JWT_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')} (see .env.example)`);
  process.exit(1);
}

const app = express();
const port = Number(process.env.PORT) || 2002;

app.use(express.json());
// Allowed frontend origins: CLIENT_URL (comma separated) or the deployed defaults.
const DEFAULT_ORIGINS = ['https://greenacre-frontend.onrender.com', 'http://localhost:3000'];
app.use(cors({
  origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map((o) => o.trim()) : DEFAULT_ORIGINS,
  credentials: true
}));
app.use('/uploads', express.static(UPLOAD_DIR));

app.use('/api/user', userRoutes);
app.use('/api/property', propertyRoutes);
app.use('/api/article', articleRoutes);
app.use('/api/auction', auctionRoutes);
app.use('/api/bidder', bidderRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/image', imageRoutes);

// Dev tools (user switcher, mail outbox): only mounted when dev mode is on.
if (devModeEnabled()) {
  app.use('/api/dev', devRoutes);
  console.warn('*** DEV MODE ON: /api/dev lets anyone on this machine log in as any user, and emails are not sent. Never use in production. ***');
}

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler: upload errors become 400s, anything else a 500
// (without leaking internals to the client).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err.status === 400) {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

configDb().then(() => {
  app.listen(port, () => {
    console.log('Server is running at port No:', port);
  });
});
