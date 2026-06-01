# University Admin Panel

A complete, production-ready admin backend panel built with **Node.js + Express + EJS + MySQL**.  
Designed to plug into your **existing** website and database — nothing in your existing codebase is modified.

---

## Project Structure

```
admin-panel/
├── server.js               ← Entry point
├── setup.js                ← One-time DB migration (run once)
├── .env.example            ← Copy to .env and fill in
├── package.json
├── config/
│   └── db.js               ← MySQL connection pool
├── middleware/
│   └── auth.js             ← Session-based admin guard
├── routes/
│   ├── auth.js             ← Login / logout
│   ├── dashboard.js        ← Stats overview
│   ├── users.js            ← User CRUD, suspend, wallet adjust
│   ├── plans.js            ← Membership plan CRUD
│   ├── requests.js         ← Plan request approve/reject
│   ├── logs.js             ← Activity log viewer
│   └── settings.js         ← Admin accounts + password change
├── utils/
│   └── logger.js           ← Activity logger + notification writer
├── views/
│   ├── login.ejs
│   ├── dashboard.ejs
│   ├── 404.ejs / error.ejs
│   ├── partials/           ← head, sidebar, topbar
│   ├── users/              ← index, detail
│   ├── plans/              ← index
│   ├── requests/           ← index (tabbed), detail
│   ├── logs/               ← index
│   └── settings/           ← index
└── public/
    ├── css/admin.css
    ├── js/admin.js
    └── uploads/            ← Screenshot uploads stored here
```

---

## Quick Start

### 1. Install dependencies

```bash
cd admin-panel
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_NAME=your_existing_database
SESSION_SECRET=a_long_random_string
ADMIN_PREFIX=/admin
SITE_URL=http://yourdomain.com
```

### 3. Run the one-time setup

This creates **3 new tables only** (`admin_accounts`, `admin_activity_logs`, `admin_notifications`)  
and seeds a default superadmin. **Your existing tables are never touched.**

```bash
node setup.js
```

Output will show:
```
[✓] admin_accounts table ready
[✓] admin_activity_logs table ready
[✓] admin_notifications table ready
[✓] Default admin created:
    Email   : admin@admin.com
    Password: Admin@1234
    ⚠  CHANGE THIS PASSWORD after first login!
```

### 4. Start the admin panel

```bash
npm start
# or for development with auto-reload:
npm run dev
```

Visit: **http://localhost:3001/admin/login**

---

## Integration With Your Existing Express App

### Option A — Standalone (Recommended for production)

Run the admin panel as a **separate process on a different port**.  
Use Nginx to proxy `/admin` to port 3001:

```nginx
location /admin {
    proxy_pass http://127.0.0.1:3001/admin;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

### Option B — Mount into your existing Express app

In your main `app.js`/`server.js`:

```js
const adminApp = require('./admin-panel/server');
// The admin panel self-registers on its own port, 
// or you can mount its router:

const adminRouter = require('./admin-panel/routes'); // if you export a router
app.use('/admin', adminRouter);
```

---

## Database Column Compatibility

The admin panel is built to work with **common column naming conventions**.  
It gracefully handles both `status = 'active'/'suspended'` and `suspended = 0/1` boolean columns.

### Expected columns in your existing tables:

**`users` table** (minimum required):
| Column | Type |
|--------|------|
| `id` | INT PK |
| `name` | VARCHAR |
| `email` | VARCHAR |
| `created_at` | DATETIME |

**Optional columns** the panel will use if present:
- `wallet_balance` DECIMAL
- `status` VARCHAR (`active`/`suspended`)
- `suspended` TINYINT
- `phone` VARCHAR
- `role` VARCHAR
- `active_plan_id` INT
- `plan_expires_at` DATETIME

**`membership_plans` table** (minimum required):
| Column | Type |
|--------|------|
| `id` | INT PK |
| `title` | VARCHAR |
| `price` | DECIMAL |
| `duration` | INT (days) |
| `status` | VARCHAR (`active`/`inactive`) |
| `created_at` | DATETIME |

Optional: `description`, `features` (newline-separated text)

**`plan_requests` table** (minimum required):
| Column | Type |
|--------|------|
| `id` | INT PK |
| `user_id` | INT FK |
| `plan_id` | INT FK |
| `transaction_id` | VARCHAR |
| `status` | VARCHAR (`pending`/`approved`/`rejected`) |
| `created_at` | DATETIME |

Optional: `amount`, `screenshot`, `payment_method`, `admin_remark`, `notes`, `approved_at`, `rejected_at`, `expires_at`

**`transactions` table** (optional, for wallet history):
| Column | Type |
|--------|------|
| `id` | INT PK |
| `user_id` | INT FK |
| `amount` | DECIMAL |
| `type` | VARCHAR (`credit`/`debit`) |
| `description` | VARCHAR |
| `created_at` | DATETIME |

---

## New Tables Created by `node setup.js`

```sql
-- Admin accounts (separate from your users table)
admin_accounts (id, name, email, password_hash, role, is_active, last_login, created_at)

-- Every admin action is logged automatically
admin_activity_logs (id, admin_id, admin_name, action, target_type, target_id, details, ip_address, created_at)

-- Notifications sent to users on approval/rejection
admin_notifications (id, user_id, type, title, message, is_read, created_at)
```

---

## Features

| Feature | Description |
|---------|-------------|
| 🔐 Admin Auth | Secure bcrypt login, session-based, role-based access |
| 👥 User Management | Search, view, edit, suspend/activate, delete, adjust wallet |
| 💎 Plan Management | Create, edit, enable/disable, delete plans |
| 📋 Request Approval | Tabbed pending/approved/rejected, approve with expiry auto-set |
| 📊 Activity Logs | Every admin action logged with IP, timestamp, target |
| 🔔 Notifications | DB notifications written on approve/reject |
| 🌙 Dark/Light Mode | Persisted per-browser via localStorage |
| 📱 Responsive | Mobile-friendly sidebar with hamburger menu |
| 🖼 Screenshot Viewer | Full-size modal for payment screenshot review |

---

## Security Notes

- Change the default admin password immediately after setup
- Set a strong `SESSION_SECRET` in `.env`
- In production: set `NODE_ENV=production` (enables secure cookies)
- Restrict `/admin` with IP allowlist in Nginx for extra security
- Screenshots are stored locally; consider S3 for production

---

## Default Credentials (change immediately)

```
Email:    admin@admin.com
Password: Admin@1234
```
