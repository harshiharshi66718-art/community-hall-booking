const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { saveFile, registrationUpload } = require('../uploadStore');
const { generateToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

const upload = registrationUpload();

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
      INSERT INTO users (full_name, email, phone, organization, password_hash, role, account_status)
      VALUES (?, ?, ?, ?, ?, 'user', 'Active')
    `).run(full_name.trim(), normalizedEmail, phone.trim(), organization.trim(), passwordHash);

    const user = db.prepare('SELECT id, full_name, email, phone, organization, role, account_status, created_at FROM users WHERE id = ?').get(Number(result.lastInsertRowid));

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

router.post(
  '/manager/register',
  upload.fields([
    { name: 'photos', maxCount: 5 },
    { name: 'verification_doc', maxCount: 1 }
  ]),
  (req, res) => {
    try {
      const {
        full_name,
        email,
        phone,
        password,
        hall_name,
        hall_address,
        hall_location,
        hall_description,
        hall_capacity,
        daily_rate,
        hourly_rate,
        facilities = '[]',
        event_types = '[]'
      } = req.body;

      if (!full_name?.trim() || !email?.trim() || !phone?.trim() || !password) {
        return res.status(400).json({ error: 'Manager name, email, phone, and password are required.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }
      if (!hall_name?.trim() || !hall_address?.trim() || !hall_location?.trim() || !hall_description?.trim() || !hall_capacity || !daily_rate) {
        return res.status(400).json({ error: 'All community hall details (name, address, city/location, description, capacity, price per day) are required.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const docFile = req.files?.verification_doc?.[0];
      const verificationDoc = docFile ? saveFile(docFile, 'doc') : '';
      const photoFiles = req.files?.photos || [];
      const images = photoFiles.length > 0
        ? photoFiles.map((f) => saveFile(f, 'hall'))
        : ['/uploads/halls/grand-civic.svg'];

      let parsedFacilities = [];
      try { parsedFacilities = JSON.parse(facilities); } catch { parsedFacilities = String(facilities).split(',').map((s) => s.trim()).filter(Boolean); }
      let parsedEvents = [];
      try { parsedEvents = JSON.parse(event_types); } catch { parsedEvents = String(event_types).split(',').map((s) => s.trim()).filter(Boolean); }

      const passwordHash = bcrypt.hashSync(password, 10);
      const calcHourly = hourly_rate ? Number(hourly_rate) : Math.max(500, Math.round(Number(daily_rate) / 8));

      db.exec('BEGIN IMMEDIATE;');
      const userRes = db.prepare(`
        INSERT INTO users (full_name, email, phone, organization, password_hash, role, account_status, verification_doc)
        VALUES (?, ?, ?, ?, ?, 'manager', 'Pending', ?)
      `).run(full_name.trim(), normalizedEmail, phone.trim(), hall_name.trim(), passwordHash, verificationDoc);

      const managerId = Number(userRes.lastInsertRowid);

      db.prepare(`
        INSERT INTO halls (
          name, location, address, capacity, hourly_rate, daily_rate, description,
          facilities, images, availability_status, manager_id, approval_status,
          contact_phone, contact_email, event_types
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', ?, 'Pending', ?, ?, ?)
      `).run(
        hall_name.trim(),
        hall_location.trim(),
        hall_address.trim(),
        Number(hall_capacity),
        calcHourly,
        Number(daily_rate),
        hall_description.trim(),
        JSON.stringify(parsedFacilities),
        JSON.stringify(images),
        managerId,
        phone.trim(),
        normalizedEmail,
        JSON.stringify(parsedEvents)
      );

      const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
      const notifStmt = db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'New Manager Registration', ?, 'warning')
      `);
      for (const admin of admins) {
        notifStmt.run(admin.id, `${full_name.trim()} registered as manager for "${hall_name.trim()}" and is awaiting approval.`);
      }
      db.exec('COMMIT;');

      res.status(201).json({
        message: 'Manager registration submitted successfully. Your account is pending administrator approval.'
      });
    } catch (err) {
      try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
      console.error('Manager register error:', err);
      res.status(500).json({ error: err.message || 'Failed to register manager.' });
    }
  }
);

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
    if (portal === 'manager' && user.role !== 'manager') {
      return res.status(403).json({ error: 'This account is not registered as a Community Hall Manager.' });
    }

    if (user.account_status === 'Pending') {
      return res.status(403).json({ error: 'Your manager account is pending administrator approval.' });
    }
    if (user.account_status === 'Rejected') {
      return res.status(403).json({ error: 'Your manager registration request was rejected by the administrator.' });
    }
    if (user.account_status === 'Deactivated') {
      return res.status(403).json({ error: 'Your account has been deactivated. Please contact the administrator.' });
    }

    const safeUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      organization: user.organization,
      role: user.role,
      account_status: user.account_status,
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
  const user = db.prepare('SELECT id, full_name, email, phone, organization, role, account_status, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({ user });
});

router.patch('/profile', requireAuth, (req, res) => {
  try {
    const { full_name, phone, organization } = req.body;
    if (!full_name?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Full name and phone number are required.' });
    }
    db.prepare('UPDATE users SET full_name = ?, phone = ?, organization = ? WHERE id = ?')
      .run(full_name.trim(), phone.trim(), (organization || '').trim(), req.user.id);
    const updated = db.prepare('SELECT id, full_name, email, phone, organization, role, account_status, created_at FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

module.exports = router;
