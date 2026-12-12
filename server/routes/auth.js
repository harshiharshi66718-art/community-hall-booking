const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { generateToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/register', (req, res) => {
  try {
    const { full_name, email, phone, organization = '', password } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!phone || phone.trim().length < 7) {
      return res.status(400).json({ error: 'A valid phone number is required.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db.prepare(`
      INSERT INTO users (full_name, email, phone, organization, password_hash, role)
      VALUES (?, ?, ?, ?, ?, 'user')
    `).run(full_name.trim(), normalizedEmail, phone.trim(), organization.trim(), passwordHash);

    const user = db.prepare('SELECT id, full_name, email, phone, organization, role, created_at FROM users WHERE id = ?').get(Number(result.lastInsertRowid));

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Welcome to CivicSpace', 'Your account is active. Browse community halls and submit booking requests anytime.', 'info')
    `).run(user.id);

    const token = generateToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register account. Please try again.' });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password, portal } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ error: 'This account does not have administrator access.' });
    }

    const safeUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      organization: user.organization,
      role: user.role,
      created_at: user.created_at
    };

    const token = generateToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Failed to sign in. Please try again.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, full_name, email, phone, organization, role, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({ user });
});

module.exports = router;
