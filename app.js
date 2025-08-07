// backend/app.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./services/db');

async function startServer() {
  // 1) Connect to MongoDB
  await connectDB();

  // 2) Create Express app
  const app = express();

  // 2.0) Enable trust proxy for Render's load balancer
  app.set('trust proxy', 1); // Trust the first proxy (Render's load balancer)

  // 2.1) Secure HTTP headers
  const helmet = require('helmet');
  app.use(helmet());

  // 2.2) Sanitize request data
  const mongoSanitize = require('@exortek/express-mongo-sanitize');
  app.use(
    mongoSanitize({
      sanitizeObjects: ['body', 'params', 'query'],
      replaceWith: '_' // turn "$gt" into "_gt", and "user.name" into "user_name"
    })
  );

  // 2.3) Rate limiting
  const rateLimit = require('express-rate-limit');
  const apiLimiter = rateLimit({
    windowMs: 60_000, // 1 minute
    max: 100, // Limit each IP to 100 requests per minute
    standardHeaders: true, // Return rate limit info in RateLimit-* headers
    legacyHeaders: false, // Disable older X-RateLimit headers
  });
  app.use('/api/v1/', apiLimiter);

  // 3) Configure CORS
  app.use(cors({
    origin: [
      'http://localhost:3000',
      'https://aldara.app',
      'https://www.aldara.app',
      'https://frontend-aldara-test.vercel.app' // Remove trailing slash
    ],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: true // Enable if your app uses cookies or auth headers
  }));

  // 4) JSON body parsing
  app.use(express.json());

  // 5) Mount routes
  app.use('/api/v1/auth', require('./routes/auth'));
  app.use('/api/v1/progress', require('./routes/progress'));
  app.use('/api/v1/referral', require('./routes/referral'));
  app.use('/api/v1/dashboard', require('./routes/dashboard'));
  app.use('/api/v1/hierarchy', require('./routes/hierarchy'));
  app.use('/api/v1/admin',      require('./routes/admin'));

  // 6) Health check
  app.get('/', (_req, res) => res.send('✅ BSCMLMDAO API is alive'));

  // 6.1) Handle 404s
  app.use((_req, res) =>
    res.status(404).json({ success: false, data: null, message: 'Not Found' })
  );

  // 6.2) Global error handler
  app.use((err, _req, res, _next) => {
    console.error('🔥 Unhandled error:', err);
    res.status(500).json({
      success: false,
      data: null,
      message: err.message || 'Internal Server Error'
    });
  });

  // 7) Start server
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => {
    console.log(`🚀 API listening on port ${PORT}`);
  });
}

startServer();