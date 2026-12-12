// Uses a hosted Turso database when TURSO_DATABASE_URL is set, otherwise a local SQLite file.

function createRemoteDb(url, authToken) {
  const Database = require('libsql');
  let conn = null;
  let lastUsed = 0;
  let inTransaction = false;

  function connection() {
    // Turso drops connections that sit idle for a few seconds, so reopen them.
    if (!conn || (!inTransaction && Date.now() - lastUsed > 5000)) {
      if (conn) {
        try { conn.close(); } catch { /* already closed */ }
      }
      conn = new Database(url, { authToken });
      conn.exec('PRAGMA foreign_keys = ON;');
    }
    lastUsed = Date.now();
    return conn;
  }

  function withRetry(fn) {
    try {
      return fn(connection());
    } catch (err) {
      if (inTransaction || !/stream/i.test(String(err.message))) throw err;
      conn = null;
      return fn(connection());
    }
  }

  const clean = (row) => {
    if (row) delete row._metadata;
    return row;
  };

  return {
    exec(sql) {
      withRetry((c) => c.exec(sql));
      if (/^\s*BEGIN/i.test(sql)) inTransaction = true;
      if (/^\s*(COMMIT|ROLLBACK)/i.test(sql)) inTransaction = false;
    },
    prepare(sql) {
      return {
        get: (...args) => clean(withRetry((c) => c.prepare(sql).get(...args))),
        all: (...args) => withRetry((c) => c.prepare(sql).all(...args)).map(clean),
        run: (...args) => withRetry((c) => c.prepare(sql).run(...args))
      };
    }
  };
}

// Copy-pasting often adds line breaks, spaces or quotes, which break the connection.
function cleanSetting(value = '') {
  return value.replace(/[\s"'`]/g, '');
}

function openDatabase(localPath) {
  const url = cleanSetting(process.env.TURSO_DATABASE_URL);
  if (url) {
    const token = cleanSetting(process.env.TURSO_AUTH_TOKEN);
    const isFile = !url.includes('://');
    if (!isFile && !/^[A-Za-z0-9._-]+$/.test(token)) {
      throw new Error('TURSO_AUTH_TOKEN is missing or not a valid token. Create a new token in Turso and paste only the token.');
    }
    return createRemoteDb(url, token);
  }

  if (process.env.RENDER) {
    // Render erases local files on every restart, so never fall back to one there.
    throw new Error('TURSO_DATABASE_URL is not set. Add it in the Render dashboard under Environment.');
  }
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(localPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  return db;
}

module.exports = { openDatabase };
