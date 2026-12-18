const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdminOrManager } = require('../middleware/auth');

const router = express.Router();

router.post('/', (req, res) => {
  try {
    const { hall_id, customer_name, customer_email, customer_phone = '', subject, message, user_id = null } = req.body;
    if (!hall_id || !customer_name?.trim() || !customer_email?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Hall, name, email, subject, and message are required.' });
    }
    const hall = db.prepare('SELECT id, name, manager_id FROM halls WHERE id = ?').get(Number(hall_id));
    if (!hall) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }

    const resInsert = db.prepare(`
      INSERT INTO enquiries (hall_id, user_id, customer_name, customer_email, customer_phone, subject, message)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(hall.id, user_id, customer_name.trim(), customer_email.trim(), customer_phone.trim(), subject.trim(), message.trim());

    if (hall.manager_id) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'New Customer Enquiry', ?, 'info')
      `).run(hall.manager_id, `${customer_name.trim()} sent an enquiry about ${hall.name}: "${subject.trim()}"`);
    }

    const created = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(Number(resInsert.lastInsertRowid));
    res.status(201).json({ enquiry: created });
  } catch (err) {
    console.error('Create enquiry error:', err);
    res.status(500).json({ error: 'Failed to submit enquiry.' });
  }
});

router.get('/', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    let query = `
      SELECT e.*, h.name AS hall_name, h.manager_id AS hall_manager_id
      FROM enquiries e
      JOIN halls h ON h.id = e.hall_id
      WHERE 1=1
    `;
    const params = [];
    if (req.user.role === 'manager') {
      query += ' AND h.manager_id = ?';
      params.push(req.user.id);
    }
    query += ' ORDER BY e.created_at DESC, e.id DESC';
    const enquiries = db.prepare(query).all(...params);
    res.json({ enquiries });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load enquiries.' });
  }
});

router.patch('/:id/reply', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const enqId = Number(req.params.id);
    const { reply } = req.body;
    if (!reply?.trim()) {
      return res.status(400).json({ error: 'Reply message is required.' });
    }
    const existing = db.prepare(`
      SELECT e.*, h.manager_id AS hall_manager_id, h.name AS hall_name
      FROM enquiries e
      JOIN halls h ON h.id = e.hall_id
      WHERE e.id = ?
    `).get(enqId);

    if (!existing) {
      return res.status(404).json({ error: 'Enquiry not found.' });
    }
    if (req.user.role === 'manager' && existing.hall_manager_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only reply to enquiries for your own community hall.' });
    }

    db.prepare(`
      UPDATE enquiries
      SET reply = ?, status = 'Replied', replied_at = datetime('now')
      WHERE id = ?
    `).run(reply.trim(), enqId);

    if (existing.user_id) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'Enquiry Replied', ?, 'success')
      `).run(existing.user_id, `Manager replied to your enquiry about ${existing.hall_name}: "${reply.trim()}"`);
    }

    const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(enqId);
    res.json({ enquiry: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send reply.' });
  }
});

module.exports = router;
