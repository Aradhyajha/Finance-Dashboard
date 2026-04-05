const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

let db = null;
const DB_PATH = path.join(__dirname, '../../data/finance.db');

async function initializeDatabase() {
  const SQL = await initSqlJs();

  // Load existing DB from disk or create new
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  createTables();
  seedData();
  persistDb();

  return db;
}

function persistDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function getDb() {
  if (!db) throw new Error('Database not initialized');
  return db;
}

function run(sql, params = []) {
  const db = getDb();
  db.run(sql, params);
  persistDb();
}

function get(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function all(sql, params = []) {
  const db = getDb();
  const results = [];
  const stmt = db.prepare(sql);
  stmt.bind(params);
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function createTables() {
  // Users table
  run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('viewer', 'analyst', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login TEXT
  )`);

  // Financial records table
  run(`CREATE TABLE IF NOT EXISTS financial_records (
    id TEXT PRIMARY KEY,
    amount REAL NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    description TEXT,
    tags TEXT DEFAULT '[]',
    created_by TEXT NOT NULL,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    deleted_at TEXT,
    deleted_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(created_by) REFERENCES users(id)
  )`);

  // Refresh tokens table
  run(`CREATE TABLE IF NOT EXISTS refresh_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  // Audit log table
  run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    resource_id TEXT,
    details TEXT,
    ip_address TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  // Indexes
  run(`CREATE INDEX IF NOT EXISTS idx_records_date ON financial_records(date)`);
  run(`CREATE INDEX IF NOT EXISTS idx_records_type ON financial_records(type)`);
  run(`CREATE INDEX IF NOT EXISTS idx_records_category ON financial_records(category)`);
  run(`CREATE INDEX IF NOT EXISTS idx_records_created_by ON financial_records(created_by)`);
  run(`CREATE INDEX IF NOT EXISTS idx_records_is_deleted ON financial_records(is_deleted)`);
}

function seedData() {
  const bcrypt = require('bcryptjs');
  const { v4: uuidv4 } = require('uuid');

  const existingAdmin = get(`SELECT id FROM users WHERE email = ?`, ['admin@finance.com']);
  if (existingAdmin) return; // Already seeded

  const passwordHash = bcrypt.hashSync('Admin@123', 12);

  const adminId = uuidv4();
  const analystId = uuidv4();
  const viewerId = uuidv4();

  run(`INSERT INTO users (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`,
    [adminId, 'admin@finance.com', passwordHash, 'System Admin', 'admin']);
  run(`INSERT INTO users (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`,
    [analystId, 'analyst@finance.com', bcrypt.hashSync('Analyst@123', 12), 'Jane Analyst', 'analyst']);
  run(`INSERT INTO users (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`,
    [viewerId, 'viewer@finance.com', bcrypt.hashSync('Viewer@123', 12), 'Bob Viewer', 'viewer']);

  // Seed financial records (last 12 months of data)
  const categories = {
    income: ['Salary', 'Freelance', 'Investment Returns', 'Rental Income', 'Bonus'],
    expense: ['Rent', 'Utilities', 'Groceries', 'Travel', 'Software', 'Marketing', 'Equipment', 'Insurance']
  };

  const now = new Date();
  for (let i = 0; i < 120; i++) {
    const daysBack = Math.floor(Math.random() * 365);
    const recDate = new Date(now);
    recDate.setDate(recDate.getDate() - daysBack);
    const type = Math.random() > 0.45 ? 'expense' : 'income';
    const catList = categories[type];
    const category = catList[Math.floor(Math.random() * catList.length)];
    const amount = type === 'income'
      ? (Math.random() * 9000 + 1000).toFixed(2)
      : (Math.random() * 3000 + 50).toFixed(2);

    run(`INSERT INTO financial_records (id, amount, type, category, date, description, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, [
      uuidv4(),
      parseFloat(amount),
      type,
      category,
      recDate.toISOString().split('T')[0],
      `${category} - ${type} entry`,
      adminId
    ]);
  }
}

module.exports = { initializeDatabase, getDb, run, get, all, persistDb };
