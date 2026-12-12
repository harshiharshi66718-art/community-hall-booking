const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, (req, res) => {
  try {
    const users = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.organization, u.role, u.created_at,
             COUNT(b.id) AS total_bookings,
             SUM(CASE WHEN b.status = 'Approved' THEN 1 ELSE 0 END) AS approved_bookings
      FROM users u
      LEFT JOIN bookings b ON b.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `).all();
    res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to load registered users.' });
  }
});

module.exports = router;
