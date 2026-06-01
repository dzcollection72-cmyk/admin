'use strict';
require('dotenv').config();
const express        = require('express');
const session        = require('express-session');
const flash          = require('connect-flash');
const methodOverride = require('method-override');
const path           = require('path');
const multer         = require('multer');
const fs             = require('fs');

const { requireAdmin } = require('./middleware/auth');
const PREFIX = process.env.ADMIN_PREFIX || '/admin';

const app = express();

// ── Upload dir ────────────────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, process.env.UPLOAD_DIR || 'public/uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// ── View engine ───────────────────────────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── Static ────────────────────────────────────────────────────────────────────
app.use(PREFIX + '/static', express.static(path.join(__dirname, 'public')));

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(methodOverride('_method'));

// ── Session ───────────────────────────────────────────────────────────────────
app.use(session({
  secret: process.env.SESSION_SECRET || 'change_me_please_in_production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  },
}));
app.use(flash());

// ── Global locals ─────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.locals.admin      = req.session.admin || null;
  res.locals.PREFIX     = PREFIX;
  res.locals.flashSuccess = req.flash('success');
  res.locals.flashError   = req.flash('error');
  res.locals.currentPath  = req.path;
  next();
});

// ── File upload (multer) ──────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => {
    const ext  = path.extname(file.originalname);
    const name = Date.now() + '-' + Math.round(Math.random() * 1e6) + ext;
    cb(null, name);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|pdf/;
    cb(null, allowed.test(path.extname(file.originalname).toLowerCase()));
  },
});
app.locals.upload = upload;

// ── Routes ────────────────────────────────────────────────────────────────────
const authRouter     = require('./routes/auth');
const dashRouter     = require('./routes/dashboard');
const usersRouter    = require('./routes/users');
const plansRouter    = require('./routes/plans');
const requestsRouter = require('./routes/requests');
const logsRouter     = require('./routes/logs');
const settingsRouter = require('./routes/settings');

app.use(PREFIX,                        authRouter);
app.use(PREFIX + '/dashboard',         requireAdmin, dashRouter);
app.use(PREFIX + '/users',             requireAdmin, usersRouter);
app.use(PREFIX + '/plans',             requireAdmin, plansRouter);
app.use(PREFIX + '/requests',          requireAdmin, requestsRouter);
app.use(PREFIX + '/logs',              requireAdmin, logsRouter);
app.use(PREFIX + '/settings',          requireAdmin, settingsRouter);

// ── Root redirect ─────────────────────────────────────────────────────────────
app.get(PREFIX,           (req, res) => res.redirect(PREFIX + '/dashboard'));
app.get(PREFIX + '/',     (req, res) => res.redirect(PREFIX + '/dashboard'));

// ── API: notifications (polled by frontend) ───────────────────────────────────
const db = require('./config/db');
app.get(PREFIX + '/api/notifications', requireAdmin, async (req, res) => {
  try {
    const [[{ count }]] = await db.query(
      "SELECT COUNT(*) AS count FROM plan_requests WHERE status = 'pending'"
    );
    const [logs] = await db.query(
      'SELECT * FROM admin_activity_logs ORDER BY created_at DESC LIMIT 5'
    );
    res.json({ pendingCount: count, recentLogs: logs });
  } catch { res.json({ pendingCount: 0, recentLogs: [] }); }
});

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render('404', { title: '404 Not Found' });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err);
  res.status(500).render('error', { title: 'Server Error', err });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🚀 Admin Panel running at http://localhost:${PORT}${PREFIX}`);
  console.log(`   Login: http://localhost:${PORT}${PREFIX}/login\n`);
});

module.exports = app;
