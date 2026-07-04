require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');
const swaggerSpec = require('./config/swagger');
const { success } = require('./utils/response');

// Routes
const authRoutes = require('./routes/auth');
const orgRoutes = require('./routes/organizations');
const volunteerRoutes = require('./routes/volunteers');
const caseRoutes = require('./routes/cases');

const app = express();

// ── Security ────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*', credentials: true }));
app.set('trust proxy', 1);

// ── Rate Limiting ────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please slow down.' },
});
app.use('/api/', limiter);

// Stricter limiter on auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  message: { success: false, message: 'Too many auth attempts, try again later.' },
});
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);

// ── Body Parsing & Compression ────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// ── HTTP Request Logging ─────────────────────────────────────
app.use(
  morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
    skip: (req) => req.path === '/health',
  })
);

// ── Health Check ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'welfare-ops-api',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
});

// ── Swagger Docs ─────────────────────────────────────────────
const swaggerCss = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; }

  body {
    background: #080c10 !important;
    font-family: 'IBM Plex Sans', sans-serif !important;
  }

  /* ── Top banner ── */
  .swagger-ui .topbar { display: none !important; }

  /* Custom header injected via JS — styled below */
  #welfare-header {
    background: linear-gradient(135deg, #080c10 0%, #0d1117 50%, #080c10 100%);
    border-bottom: 1px solid #00ff9520;
    padding: 28px 40px 24px;
    display: flex;
    align-items: center;
    gap: 20px;
    position: relative;
    overflow: hidden;
  }
  #welfare-header::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse 600px 200px at 30% 50%, #00ff9508, transparent);
    pointer-events: none;
  }
  #welfare-header .wh-icon {
    width: 44px; height: 44px;
    background: linear-gradient(135deg, #00ff95, #00d4ff);
    border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
    flex-shrink: 0;
    box-shadow: 0 0 24px #00ff9540;
  }
  #welfare-header .wh-text h1 {
    margin: 0;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 20px;
    font-weight: 600;
    color: #e6edf3;
    letter-spacing: -0.3px;
  }
  #welfare-header .wh-text p {
    margin: 3px 0 0;
    font-size: 12px;
    color: #8b949e;
    font-family: 'IBM Plex Sans', sans-serif;
    font-weight: 300;
  }
  #welfare-header .wh-badges {
    margin-left: auto;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  #welfare-header .wh-badge {
    padding: 4px 10px;
    border-radius: 20px;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.5px;
  }
  #welfare-header .wh-badge.green {
    background: #00ff9515;
    color: #00ff95;
    border: 1px solid #00ff9530;
  }
  #welfare-header .wh-badge.blue {
    background: #00d4ff15;
    color: #00d4ff;
    border: 1px solid #00d4ff30;
  }

  /* ── Main wrapper ── */
  .swagger-ui { background: transparent !important; }

  .swagger-ui .wrapper {
    background: transparent !important;
    padding: 0 32px 60px !important;
    max-width: 1100px !important;
  }

  /* ── Info block ── */
  .swagger-ui .info {
    background: #0d1117 !important;
    border: 1px solid #21262d !important;
    border-radius: 12px !important;
    padding: 24px 28px !important;
    margin: 28px 0 !important;
  }
  .swagger-ui .info .title {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 22px !important;
    color: #e6edf3 !important;
    font-weight: 600 !important;
  }
  .swagger-ui .info p, .swagger-ui .info li {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #8b949e !important;
    font-size: 13px !important;
    line-height: 1.6 !important;
  }
  .swagger-ui .info .base-url {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 11px !important;
    color: #00ff95 !important;
    background: #00ff9510 !important;
    padding: 4px 10px !important;
    border-radius: 6px !important;
    border: 1px solid #00ff9525 !important;
    display: inline-block !important;
    margin-top: 8px !important;
  }

  /* ── Scheme container (server selector) ── */
  .swagger-ui .scheme-container {
    background: #0d1117 !important;
    border: 1px solid #21262d !important;
    border-radius: 10px !important;
    padding: 16px 24px !important;
    box-shadow: none !important;
    margin-bottom: 20px !important;
  }
  .swagger-ui .scheme-container .schemes > label {
    color: #8b949e !important;
    font-family: 'IBM Plex Sans', sans-serif !important;
    font-size: 11px !important;
    text-transform: uppercase !important;
    letter-spacing: 1px !important;
    font-weight: 500 !important;
  }

  /* ── Authorize button ── */
  .swagger-ui .btn.authorize {
    background: transparent !important;
    border: 1px solid #00ff9540 !important;
    color: #00ff95 !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    border-radius: 8px !important;
    padding: 8px 18px !important;
    transition: all 0.2s ease !important;
    letter-spacing: 0.3px !important;
  }
  .swagger-ui .btn.authorize:hover {
    background: #00ff9512 !important;
    border-color: #00ff95 !important;
    box-shadow: 0 0 16px #00ff9520 !important;
  }
  .swagger-ui .btn.authorize svg { fill: #00ff95 !important; }

  /* ── Tag sections ── */
  .swagger-ui .opblock-tag {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    color: #e6edf3 !important;
    border-bottom: 1px solid #21262d !important;
    padding: 14px 0 !important;
    letter-spacing: 0.2px !important;
  }
  .swagger-ui .opblock-tag:hover { background: transparent !important; }
  .swagger-ui .opblock-tag small {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #6e7681 !important;
    font-weight: 300 !important;
    font-size: 12px !important;
  }

  /* ── Operation blocks ── */
  .swagger-ui .opblock {
    border-radius: 10px !important;
    border: 1px solid #21262d !important;
    background: #0d1117 !important;
    box-shadow: none !important;
    margin: 6px 0 !important;
    overflow: hidden !important;
    transition: border-color 0.2s !important;
  }
  .swagger-ui .opblock:hover { border-color: #30363d !important; }

  /* GET */
  .swagger-ui .opblock.opblock-get {
    border-left: 3px solid #00d4ff !important;
    background: #0d1117 !important;
  }
  .swagger-ui .opblock.opblock-get .opblock-summary-method {
    background: #00d4ff18 !important;
    color: #00d4ff !important;
  }
  /* POST */
  .swagger-ui .opblock.opblock-post {
    border-left: 3px solid #00ff95 !important;
    background: #0d1117 !important;
  }
  .swagger-ui .opblock.opblock-post .opblock-summary-method {
    background: #00ff9518 !important;
    color: #00ff95 !important;
  }
  /* PATCH */
  .swagger-ui .opblock.opblock-patch {
    border-left: 3px solid #f0a500 !important;
    background: #0d1117 !important;
  }
  .swagger-ui .opblock.opblock-patch .opblock-summary-method {
    background: #f0a50018 !important;
    color: #f0a500 !important;
  }
  /* DELETE */
  .swagger-ui .opblock.opblock-delete {
    border-left: 3px solid #ff4d6d !important;
    background: #0d1117 !important;
  }
  .swagger-ui .opblock.opblock-delete .opblock-summary-method {
    background: #ff4d6d18 !important;
    color: #ff4d6d !important;
  }

  .swagger-ui .opblock-summary-method {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    border-radius: 6px !important;
    min-width: 62px !important;
    letter-spacing: 0.5px !important;
  }
  .swagger-ui .opblock-summary-path {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 13px !important;
    color: #c9d1d9 !important;
    font-weight: 400 !important;
  }
  .swagger-ui .opblock-summary-description {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #6e7681 !important;
    font-size: 12px !important;
  }
  .swagger-ui .opblock-summary { padding: 10px 14px !important; }
  .swagger-ui .opblock-summary:hover { background: #161b22 !important; }

  /* Lock icons */
  .swagger-ui .opblock-summary-path__deprecated { color: #6e7681 !important; }
  .swagger-ui .authorization__btn svg { fill: #6e7681 !important; }
  .swagger-ui .authorization__btn.locked svg { fill: #00ff95 !important; }

  /* ── Expanded block body ── */
  .swagger-ui .opblock-body, .swagger-ui .opblock-section {
    background: #080c10 !important;
  }
  .swagger-ui .opblock-description-wrapper p,
  .swagger-ui .opblock-external-docs-wrapper p,
  .swagger-ui .opblock-title_normal p {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #8b949e !important;
    font-size: 13px !important;
  }
  .swagger-ui .tab li { color: #8b949e !important; font-family: 'IBM Plex Sans', sans-serif !important; }
  .swagger-ui .tab li.active { color: #e6edf3 !important; border-bottom: 2px solid #00ff95 !important; }

  /* ── Try it out button ── */
  .swagger-ui .try-out__btn {
    background: transparent !important;
    border: 1px solid #30363d !important;
    color: #8b949e !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 11px !important;
    border-radius: 6px !important;
    padding: 5px 14px !important;
    transition: all 0.2s !important;
  }
  .swagger-ui .try-out__btn:hover {
    border-color: #00d4ff !important;
    color: #00d4ff !important;
  }

  /* ── Execute button ── */
  .swagger-ui .btn.execute {
    background: linear-gradient(135deg, #00ff95, #00d4aa) !important;
    border: none !important;
    color: #080c10 !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    border-radius: 8px !important;
    padding: 9px 22px !important;
    letter-spacing: 0.3px !important;
    transition: all 0.2s !important;
  }
  .swagger-ui .btn.execute:hover {
    box-shadow: 0 0 20px #00ff9540 !important;
    transform: translateY(-1px) !important;
  }

  /* ── Inputs ── */
  .swagger-ui input[type=text], .swagger-ui textarea, .swagger-ui select {
    background: #161b22 !important;
    border: 1px solid #30363d !important;
    color: #e6edf3 !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 12px !important;
    border-radius: 7px !important;
    padding: 8px 12px !important;
  }
  .swagger-ui input[type=text]:focus, .swagger-ui textarea:focus {
    border-color: #00ff9560 !important;
    outline: none !important;
    box-shadow: 0 0 0 3px #00ff9510 !important;
  }
  .swagger-ui .parameter__name {
    font-family: 'IBM Plex Mono', monospace !important;
    color: #c9d1d9 !important;
    font-size: 13px !important;
    font-weight: 500 !important;
  }
  .swagger-ui .parameter__type {
    color: #00d4ff !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 11px !important;
  }
  .swagger-ui table thead tr th {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #8b949e !important;
    font-size: 11px !important;
    text-transform: uppercase !important;
    letter-spacing: 0.8px !important;
    border-bottom: 1px solid #21262d !important;
    font-weight: 500 !important;
    padding: 8px 12px !important;
  }
  .swagger-ui table tbody tr td {
    border-bottom: 1px solid #161b22 !important;
    padding: 8px 12px !important;
    color: #c9d1d9 !important;
  }

  /* ── Response section ── */
  .swagger-ui .responses-wrapper { background: #080c10 !important; }
  .swagger-ui .response-col_status {
    font-family: 'IBM Plex Mono', monospace !important;
    font-weight: 600 !important;
    color: #00ff95 !important;
    font-size: 13px !important;
  }
  .swagger-ui .response-col_description p {
    font-family: 'IBM Plex Sans', sans-serif !important;
    color: #8b949e !important;
    font-size: 13px !important;
  }
  .swagger-ui .highlight-code, .swagger-ui .microlight {
    background: #080c10 !important;
    border: 1px solid #21262d !important;
    border-radius: 8px !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 12px !important;
    line-height: 1.6 !important;
    padding: 14px !important;
    color: #e6edf3 !important;
  }
  .swagger-ui .curl-command { color: #00d4ff !important; }

  /* ── Models section ── */
  .swagger-ui section.models {
    background: #0d1117 !important;
    border: 1px solid #21262d !important;
    border-radius: 10px !important;
  }
  .swagger-ui section.models h4 {
    color: #e6edf3 !important;
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 13px !important;
    font-weight: 600 !important;
  }
  .swagger-ui .model-title { color: #00d4ff !important; font-family: 'IBM Plex Mono', monospace !important; }
  .swagger-ui .model { color: #c9d1d9 !important; font-family: 'IBM Plex Mono', monospace !important; font-size: 12px !important; }

  /* ── Scrollbar ── */
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: #080c10; }
  ::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover { background: #484f58; }

  /* ── Required badge ── */
  .swagger-ui .parameter__name.required::after {
    color: #ff4d6d !important;
    font-size: 10px !important;
  }
  .swagger-ui .required { color: #ff4d6d !important; }

  /* ── Loading spinner ── */
  .swagger-ui .loading-container .loading::after { border-color: #00ff95 transparent !important; }
`;

const swaggerOptions = {
  customSiteTitle: 'Welfare Ops API',
  customCss: swaggerCss,
  customJs: `
    window.addEventListener('load', () => {
      const wrapper = document.querySelector('.swagger-ui');
      if (!wrapper) return;
      const header = document.createElement('div');
      header.id = 'welfare-header';
      header.innerHTML = \`
        <div class="wh-icon">🌍</div>
        <div class="wh-text">
          <h1>Welfare Ops API</h1>
          <p>Multi-Tenant Welfare Operations Platform · Secure · Scalable · Production-Ready</p>
        </div>
        <div class="wh-badges">
          <span class="wh-badge green">v1.0.0</span>
          <span class="wh-badge blue">OAS 3.0</span>
        </div>
      \`;
      document.body.insertBefore(header, document.body.firstChild);
    });
  `,
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    filter: true,
    tryItOutEnabled: false,
    defaultModelsExpandDepth: -1,
  },
};

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerOptions));

// ── API Routes ───────────────────────────────────────────────
const API = '/api/v1';
app.use(`${API}/auth`, authRoutes);
app.use(`${API}/organizations`, orgRoutes);
app.use(`${API}/volunteers`, volunteerRoutes);
app.use(`${API}/cases`, caseRoutes);

// ── 404 Handler ──────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` });
});

// ── Global Error Handler ─────────────────────────────────────
app.use(errorHandler);

module.exports = app;
