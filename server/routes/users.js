const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, (req, res) => {
  try {
    const { role = 'All', status = 'All' } = req.query;
    let query = `
      SELECT u.id, u.full_name, u.email, u.phone, u.organization, u.role,
             u.account_status, u.verification_doc, u.created_at,
             COUNT(DISTINCT b.id) AS total_bookings,
             SUM(CASE WHEN b.status = 'Approved' THEN 1 ELSE 0 END) AS approved_bookings,
             (SELECT COUNT(*) FROM halls h WHERE h.manager_id = u.id) AS managed_halls_count
      FROM users u
      LEFT JOIN bookings b ON b.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (role && role !== 'All') {
      query += ' AND u.role = ?';
      params.push(role);
    }
    if (status && status !== 'All') {
      query += ' AND u.account_status = ?';
      params.push(status);
    }
    query += ' GROUP BY u.id ORDER BY u.created_at DESC';

    const users = db.prepare(query).all(...params);
    res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to load registered users.' });
  }
});

router.patch('/:id/status', requireAuth, requireAdmin, (req, res) => {
  try {
    const targetId = Number(req.params.id);
    const { account_status } = req.body;
    if (!['Active', 'Rejected', 'Deactivated', 'Pending'].includes(account_status)) {
      return res.status(400).json({ error: 'Invalid account status.' });
    }
    const target = db.prepare('SELECT id, full_name, role FROM users WHERE id = ?').get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot change your own account status.' });
    }

    db.prepare('UPDATE users SET account_status = ? WHERE id = ?').run(account_status, targetId);

    const notifType = account_status === 'Active' ? 'success' : account_status === 'Rejected' ? 'error' : 'warning';
    const msg = account_status === 'Active'
      ? 'Your Community Hall Manager account has been approved! You can now sign in and manage your hall.'
      : account_status === 'Rejected'
        ? 'Your Community Hall Manager registration request was rejected by the administrator.'
        : `Your account status was updated to ${account_status}.`;

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Account Status Updated', ?, ?)
    `).run(targetId, msg, notifType);

    const updated = db.prepare('SELECT id, full_name, email, phone, organization, role, account_status, created_at FROM users WHERE id = ?').get(targetId);
    res.json({ user: updated });
  } catch (err) {
    console.error('Update user status error:', err);
    res.status(500).json({ error: 'Failed to update account status.' });
  }
});

module.exports = router;
