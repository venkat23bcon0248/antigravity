const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { runStmt, queryOne } = require('../database/init');

function register(name, email, password) {
  const existing = queryOne('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) {
    return { error: 'Email already registered', status: 409 };
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = runStmt(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [name, email, passwordHash]
  );

  const token = jwt.sign(
    { id: result.lastInsertRowid, email },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

  return {
    data: {
      token,
      user: { id: result.lastInsertRowid, name, email },
    },
  };
}

function login(email, password) {
  const user = queryOne('SELECT id, name, email, password_hash FROM users WHERE email = ?', [email]);
  if (!user) {
    return { error: 'Invalid credentials', status: 401 };
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    return { error: 'Invalid credentials', status: 401 };
  }

  const token = jwt.sign(
    { id: user.id, email: user.email },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

  return {
    data: {
      token,
      user: { id: user.id, name: user.name, email: user.email },
    },
  };
}

module.exports = { register, login };
