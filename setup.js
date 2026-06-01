'use strict';
/**
 * setup.js — run once: node setup.js
 * Creates only the admin-panel tables that don't already exist.
 * Your existing tables (users, plans, etc.) are NEVER modified.
 */
require('dotenv').config();
const db = require('./config/db');
const bcrypt = require('bcryptjs');

async function setup() {
  const conn = await db.getConnection();
  try {
    console.log('\n[SETUP] Running admin panel migrations...\n');

    // ── 1. Admin accounts ────────────────────────────────────────────────────
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_accounts (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        name          VARCHAR(100)        NOT NULL,
        email         VARCHAR(150)        NOT NULL UNIQUE,
        password_hash VARCHAR(255)        NOT NULL,
        role          ENUM('superadmin','admin','moderator') DEFAULT 'admin',
        is_active     TINYINT(1)          DEFAULT 1,
        last_login    DATETIME,
        created_at    DATETIME            DEFAULT CURRENT_TIMESTAMP,
        updated_at    DATETIME            DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('[✓] admin_accounts table ready');

    // ── 2. Activity logs ─────────────────────────────────────────────────────
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_activity_logs (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        admin_id    INT          NOT NULL,
        admin_name  VARCHAR(100) NOT NULL,
        action      VARCHAR(255) NOT NULL,
        target_type VARCHAR(50),
        target_id   VARCHAR(50),
        details     TEXT,
        ip_address  VARCHAR(45),
        created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_admin   (admin_id),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('[✓] admin_activity_logs table ready');

    // ── 3. Notifications ─────────────────────────────────────────────────────
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        user_id    INT          NOT NULL,
        type       VARCHAR(50)  NOT NULL,
        title      VARCHAR(255) NOT NULL,
        message    TEXT         NOT NULL,
        is_read    TINYINT(1)   DEFAULT 0,
        created_at DATETIME     DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_user (user_id),
        INDEX idx_read (is_read)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('[✓] admin_notifications table ready');

    // ── 4. Sessions table (express-mysql-session optional, file-based default) 
    // Skipped — using memory/file sessions by default.

    // ── 5. Seed default superadmin ───────────────────────────────────────────
    const [rows] = await conn.query('SELECT id FROM admin_accounts WHERE email = ?', ['admin@admin.com']);
    if (rows.length === 0) {
      const hash = await bcrypt.hash('Admin@1234', 12);
      await conn.query(
        'INSERT INTO admin_accounts (name, email, password_hash, role) VALUES (?,?,?,?)',
        ['Super Admin', 'admin@admin.com', hash, 'superadmin']
      );
      console.log('\n[✓] Default admin created:');
      console.log('    Email   : admin@admin.com');
      console.log('    Password: Admin@1234');
      console.log('    ⚠  CHANGE THIS PASSWORD after first login!\n');
    } else {
      console.log('[✓] Admin account already exists — skipping seed');
    }

    console.log('\n[SETUP] All done! Start the server with: npm start\n');
  } catch (err) {
    console.error('[SETUP ERROR]', err);
  } finally {
    conn.release();
    process.exit(0);
  }
}

setup();
