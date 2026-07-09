const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const config = require('../config');

let db = null;
let dbReady = null;

function initDb() {
  if (dbReady) return dbReady;

  dbReady = (async () => {
    const SQL = await initSqlJs();

    const dbDir = path.dirname(config.db.path);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    if (fs.existsSync(config.db.path)) {
      const buffer = fs.readFileSync(config.db.path);
      db = new SQL.Database(buffer);
    } else {
      db = new SQL.Database();
    }

    db.run('PRAGMA foreign_keys = ON');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    db.run(schema);

    saveDb();
    console.log('[DB] SQLite (sql.js) initialized at', config.db.path);
    return db;
  })();

  return dbReady;
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(config.db.path, buffer);
}

function closeDb() {
  if (db) {
    saveDb();
    db.close();
    db = null;
    dbReady = null;
  }
}

// Helper: run a statement that modifies data. Returns { changes, lastInsertRowid }
function runStmt(sql, params = []) {
  db.run(sql, params);
  const changesResult = db.exec('SELECT changes() as c, last_insert_rowid() as r');
  const changes = changesResult[0]?.values[0][0] || 0;
  const lastInsertRowid = changesResult[0]?.values[0][1] || 0;
  saveDb();
  return { changes, lastInsertRowid };
}

// Helper: query rows as array of objects
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// Helper: query single row as object
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || null;
}

module.exports = { initDb, getDb, closeDb, saveDb, runStmt, queryAll, queryOne };
