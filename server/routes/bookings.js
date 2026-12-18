const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin, requireAdminOrManager } = require('../middleware/auth');

const router = express.Router();

function timeToMinutes(hhmm) {
  const [h, m] = (hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function findOverlappingApproved(hallId, eventDate, startTime, endTime, excludeBookingId = null) {
  if (excludeBookingId) {
    return db.prepare(`
      SELECT id, booking_code, event_title, start_time, end_time
      FROM bookings
      WHERE hall_id = ?
        AND event_date = ?
        AND status = 'Approved'
        AND id != ?
        AND start_time < ?
        AND end_time > ?
    `).get(hallId, eventDate, excludeBookingId, endTime, startTime);
  }
  return db.prepare(`
    SELECT id, booking_code, event_title, start_time, end_time
    FROM bookings
    WHERE hall_id = ?
      AND event_date = ?
      AND status = 'Approved'
      AND start_time < ?
      AND end_time > ?
  `).get(hallId, eventDate, endTime, startTime);
}

router.get('/availability', (req, res) => {
  try {
    const { hallId, date, startTime, endTime } = req.query;
    if (!hallId || !date) {
      return res.status(400).json({ error: 'hallId and date are required.' });
    }
    const hall = db.prepare('SELECT id, name, availability_status FROM halls WHERE id = ?').get(Number(hallId));
    if (!hall) {
      return res.status(404).json({ error: 'Hall not found.' });
    }

    const blocked = db.prepare('SELECT * FROM hall_blocked_dates WHERE hall_id = ? AND blocked_date = ?').get(Number(hallId), date);
    const approvedSlots = db.prepare(`
      SELECT id, booking_code, start_time, end_time, event_title
      FROM bookings
      WHERE hall_id = ? AND event_date = ? AND status = 'Approved'
      ORDER BY start_time ASC
    `).all(Number(hallId), date);

    let conflict = null;
    if (startTime && endTime) {
      conflict = findOverlappingApproved(Number(hallId), date, startTime, endTime);
    }

    res.json({
      hallStatus: hall.availability_status,
      isBlockedDate: Boolean(blocked),
      blockedReason: blocked?.reason || null,
      approvedSlots,
      hasConflict: Boolean(conflict) || Boolean(blocked),
      conflictBooking: conflict || null
    });
  } catch (err) {
    console.error('Availability check error:', err);
    res.status(500).json({ error: 'Failed to check hall availability.' });
  }
});

router.get('/stats', requireAuth, (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const totalUsers = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'user'").get().count;
      const totalManagers = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'manager'").get().count;
      const pendingManagers = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'manager' AND account_status = 'Pending'").get().count;
      const totalHalls = db.prepare('SELECT COUNT(*) AS count FROM halls').get().count;
      const pendingHalls = db.prepare("SELECT COUNT(*) AS count FROM halls WHERE approval_status = 'Pending'").get().count;
      const availableHalls = db.prepare("SELECT COUNT(*) AS count FROM halls WHERE availability_status = 'Available' AND approval_status = 'Approved'").get().count;
      const pendingBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'Pending'").get().count;
      const approvedBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'Approved'").get().count;
      const rejectedBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'Rejected'").get().count;
      const cancelledBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'Cancelled'").get().count;
      const totalRevenue = db.prepare("SELECT COALESCE(SUM(total_amount), 0) AS total FROM bookings WHERE status = 'Approved'").get().total;

      const hallBookings = db.prepare(`
        SELECT h.name, COUNT(b.id) AS total_bookings,
               SUM(CASE WHEN b.status = 'Approved' THEN 1 ELSE 0 END) AS approved_count
        FROM halls h
        LEFT JOIN bookings b ON b.hall_id = h.id
        GROUP BY h.id
        ORDER BY total_bookings DESC
      `).all();

      const recentActivity = db.prepare(`
        SELECT b.*, h.name AS hall_name, h.location AS hall_location, u.full_name AS user_name
        FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        JOIN users u ON u.id = b.user_id
        ORDER BY b.updated_at DESC, b.id DESC
        LIMIT 6
      `).all();

      return res.json({
        totalUsers,
        totalManagers,
        pendingManagers,
        totalHalls,
        pendingHalls,
        availableHalls,
        pendingBookings,
        approvedBookings,
        rejectedBookings,
        cancelledBookings,
        totalRevenue,
        hallBookings,
        recentActivity
      });
    }

    if (req.user.role === 'manager') {
      const mgrId = req.user.id;
      const totalBookings = db.prepare(`
        SELECT COUNT(*) AS count FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ?
      `).get(mgrId).count;
      const pendingBookings = db.prepare(`
        SELECT COUNT(*) AS count FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ? AND b.status = 'Pending'
      `).get(mgrId).count;
      const approvedBookings = db.prepare(`
        SELECT COUNT(*) AS count FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ? AND b.status = 'Approved'
      `).get(mgrId).count;
      const rejectedBookings = db.prepare(`
        SELECT COUNT(*) AS count FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ? AND b.status = 'Rejected'
      `).get(mgrId).count;
      const totalRevenue = db.prepare(`
        SELECT COALESCE(SUM(b.total_amount), 0) AS total FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ? AND b.status = 'Approved'
      `).get(mgrId).total;
      const upcomingEvents = db.prepare(`
        SELECT COUNT(*) AS count FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        WHERE h.manager_id = ? AND b.status = 'Approved' AND b.event_date >= date('now')
      `).get(mgrId).count;
      const openEnquiries = db.prepare(`
        SELECT COUNT(*) AS count FROM enquiries e
        JOIN halls h ON h.id = e.hall_id
        WHERE h.manager_id = ? AND e.status = 'Open'
      `).get(mgrId).count;

      const myHalls = db.prepare('SELECT id, name, availability_status, approval_status FROM halls WHERE manager_id = ?').all(mgrId);
      const recentActivity = db.prepare(`
        SELECT b.*, h.name AS hall_name, u.full_name AS user_name, u.phone AS user_phone
        FROM bookings b
        JOIN halls h ON h.id = b.hall_id
        JOIN users u ON u.id = b.user_id
        WHERE h.manager_id = ?
        ORDER BY b.updated_at DESC, b.id DESC
        LIMIT 6
      `).all(mgrId);

      return res.json({
        totalBookings,
        pendingBookings,
        approvedBookings,
        rejectedBookings,
        totalRevenue,
        upcomingEvents,
        openEnquiries,
        myHalls,
        recentActivity
      });
    }

    const userId = req.user.id;
    const totalBookings = db.prepare('SELECT COUNT(*) AS count FROM bookings WHERE user_id = ?').get(userId).count;
    const pendingBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status = 'Pending'").get(userId).count;
    const approvedBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status = 'Approved'").get(userId).count;
    const rejectedBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status = 'Rejected'").get(userId).count;
    const cancelledBookings = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status = 'Cancelled'").get(userId).count;
    const availableHalls = db.prepare("SELECT COUNT(*) AS count FROM halls WHERE availability_status = 'Available' AND approval_status = 'Approved'").get().count;

    const recentActivity = db.prepare(`
      SELECT b.*, h.name AS hall_name, h.location AS hall_location
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      WHERE b.user_id = ?
      ORDER BY b.updated_at DESC, b.id DESC
      LIMIT 6
    `).all(userId);

    res.json({
      totalBookings,
      pendingBookings,
      approvedBookings,
      rejectedBookings,
      cancelledBookings,
      availableHalls,
      recentActivity
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

router.get('/reports', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const { fromDate = '', toDate = '', status = 'All', hallId = 'All' } = req.query;
    let query = `
      SELECT b.*, h.name AS hall_name, h.location AS hall_location,
             u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone, u.organization AS user_organization
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      JOIN users u ON u.id = b.user_id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'manager') {
      query += ' AND h.manager_id = ?';
      params.push(req.user.id);
    }

    if (fromDate) {
      query += ' AND b.event_date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      query += ' AND b.event_date <= ?';
      params.push(toDate);
    }
    if (status && status !== 'All') {
      query += ' AND b.status = ?';
      params.push(status);
    }
    if (hallId && hallId !== 'All') {
      query += ' AND b.hall_id = ?';
      params.push(Number(hallId));
    }

    query += ' ORDER BY b.event_date DESC, b.start_time ASC';
    const rows = db.prepare(query).all(...params);

    const summary = {
      totalRecords: rows.length,
      approvedCount: rows.filter((r) => r.status === 'Approved').length,
      pendingCount: rows.filter((r) => r.status === 'Pending').length,
      rejectedCount: rows.filter((r) => r.status === 'Rejected').length,
      cancelledCount: rows.filter((r) => r.status === 'Cancelled').length,
      approvedRevenue: rows.filter((r) => r.status === 'Approved').reduce((acc, r) => acc + Number(r.total_amount), 0)
    };

    res.json({ summary, records: rows });
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ error: 'Failed to generate booking report.' });
  }
});

router.get('/', requireAuth, (req, res) => {
  try {
    const { status = 'All', search = '', hallId = 'All' } = req.query;
    let query = `
      SELECT b.*, h.name AS hall_name, h.location AS hall_location, h.capacity AS hall_capacity,
             h.images AS hall_images, h.manager_id AS hall_manager_id,
             u.full_name AS user_name, u.email AS user_email,
             u.phone AS user_phone, u.organization AS user_organization
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      JOIN users u ON u.id = b.user_id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'user') {
      query += ' AND b.user_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'manager') {
      query += ' AND h.manager_id = ?';
      params.push(req.user.id);
    }

    if (status && status !== 'All') {
      query += ' AND b.status = ?';
      params.push(status);
    }

    if (hallId && hallId !== 'All') {
      query += ' AND b.hall_id = ?';
      params.push(Number(hallId));
    }

    query += ' ORDER BY b.created_at DESC, b.id DESC';
    let bookings = db.prepare(query).all(...params);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      bookings = bookings.filter((b) =>
        b.booking_code.toLowerCase().includes(q) ||
        b.event_title.toLowerCase().includes(q) ||
        b.hall_name.toLowerCase().includes(q) ||
        b.user_name.toLowerCase().includes(q) ||
        b.event_purpose.toLowerCase().includes(q)
      );
    }

    res.json({ bookings });
  } catch (err) {
    console.error('Get bookings error:', err);
    res.status(500).json({ error: 'Failed to load bookings.' });
  }
});

router.post('/', requireAuth, (req, res) => {
  try {
    const {
      hall_id,
      event_title,
      event_purpose,
      event_date,
      start_time,
      end_time,
      expected_guests,
      special_requirements = ''
    } = req.body;

    if (!hall_id || !event_title || !event_purpose || !event_date || !start_time || !end_time || !expected_guests) {
      return res.status(400).json({ error: 'Please complete all required booking fields.' });
    }

    const hall = db.prepare('SELECT * FROM halls WHERE id = ?').get(Number(hall_id));
    if (!hall) {
      return res.status(404).json({ error: 'Selected community hall does not exist.' });
    }
    if (hall.approval_status !== 'Approved') {
      return res.status(400).json({ error: `${hall.name} is not yet approved for public bookings.` });
    }
    if (hall.availability_status !== 'Available') {
      return res.status(400).json({ error: `${hall.name} is currently marked as ${hall.availability_status} and cannot accept bookings.` });
    }

    const blocked = db.prepare('SELECT reason FROM hall_blocked_dates WHERE hall_id = ? AND blocked_date = ?').get(hall.id, event_date);
    if (blocked) {
      return res.status(409).json({ error: `${hall.name} is unavailable on ${event_date}: ${blocked.reason}` });
    }

    const guests = Number(expected_guests);
    if (Number.isNaN(guests) || guests < 1) {
      return res.status(400).json({ error: 'Expected guests must be at least 1.' });
    }
    if (guests > hall.capacity) {
      return res.status(400).json({ error: `Expected guests (${guests}) exceeds ${hall.name} maximum capacity of ${hall.capacity}.` });
    }

    const startMin = timeToMinutes(start_time);
    const endMin = timeToMinutes(end_time);
    if (startMin === null || endMin === null || endMin <= startMin) {
      return res.status(400).json({ error: 'End time must be later than start time.' });
    }
    if (endMin - startMin < 60) {
      return res.status(400).json({ error: 'Minimum booking duration is 1 hour.' });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (event_date < todayStr) {
      return res.status(400).json({ error: 'Event date cannot be in the past.' });
    }

    const conflict = findOverlappingApproved(hall.id, event_date, start_time, end_time);
    if (conflict) {
      return res.status(409).json({
        error: `Time slot conflict: ${hall.name} already has an approved booking (${conflict.booking_code}: ${conflict.start_time}–${conflict.end_time}) on ${event_date}.`
      });
    }

    const hours = (endMin - startMin) / 60;
    const totalAmount = Number(Math.min(hours * hall.hourly_rate, hall.daily_rate).toFixed(2));
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const bookingCode = `BK-${event_date.slice(0, 4)}-${randomSuffix}`;

    const insertRes = db.prepare(`
      INSERT INTO bookings (
        booking_code, user_id, hall_id, event_title, event_purpose,
        event_date, start_time, end_time, expected_guests, special_requirements,
        total_amount, status, payment_status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Pending')
    `).run(
      bookingCode,
      req.user.id,
      hall.id,
      event_title.trim(),
      event_purpose.trim(),
      event_date,
      start_time,
      end_time,
      guests,
      special_requirements.trim(),
      totalAmount
    );

    const booking = db.prepare(`
      SELECT b.*, h.name AS hall_name, h.location AS hall_location, h.address AS hall_address
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      WHERE b.id = ?
    `).get(Number(insertRes.lastInsertRowid));

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Booking Request Submitted', ?, 'info')
    `).run(
      req.user.id,
      `Your request ${bookingCode} for ${hall.name} on ${event_date} (${start_time}–${end_time}) is pending approval.`
    );

    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'New Booking Request', ?, 'warning')
    `);
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const admin of admins) {
      insertNotif.run(admin.id, `New booking ${bookingCode} submitted for ${hall.name} on ${event_date} (${start_time}–${end_time}).`);
    }
    if (hall.manager_id) {
      insertNotif.run(hall.manager_id, `New booking ${bookingCode} received for your hall ${hall.name} on ${event_date} (${start_time}–${end_time}).`);
    }

    res.status(201).json({ booking });
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(500).json({ error: 'Failed to submit booking request.' });
  }
});

router.patch('/:id/status', requireAuth, requireAdminOrManager, (req, res) => {
  const bookingId = Number(req.params.id);
  const { status, admin_notes = '', payment_status } = req.body;

  if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }

  try {
    db.exec('BEGIN IMMEDIATE;');

    const booking = db.prepare(`
      SELECT b.*, h.name AS hall_name, h.manager_id AS hall_manager_id
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      WHERE b.id = ?
    `).get(bookingId);

    if (!booking) {
      db.exec('ROLLBACK;');
      return res.status(404).json({ error: 'Booking not found.' });
    }

    if (req.user.role === 'manager' && booking.hall_manager_id !== req.user.id) {
      db.exec('ROLLBACK;');
      return res.status(403).json({ error: 'You can only manage bookings for your own community hall.' });
    }

    if (booking.status === 'Cancelled') {
      db.exec('ROLLBACK;');
      return res.status(400).json({ error: 'Cancelled bookings cannot be modified.' });
    }

    if (status === 'Approved') {
      const conflict = findOverlappingApproved(
        booking.hall_id,
        booking.event_date,
        booking.start_time,
        booking.end_time,
        booking.id
      );
      if (conflict) {
        db.exec('ROLLBACK;');
        return res.status(409).json({
          error: `Cannot approve: overlaps with existing approved booking ${conflict.booking_code} (${conflict.event_title}, ${conflict.start_time}–${conflict.end_time}) on ${booking.event_date}.`
        });
      }
    }

    const nextPayment = payment_status || (status === 'Approved' ? 'Paid' : booking.payment_status);

    db.prepare(`
      UPDATE bookings
      SET status = ?, admin_notes = ?, payment_status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, admin_notes.trim(), nextPayment, bookingId);

    const notifType = status === 'Approved' ? 'success' : status === 'Rejected' ? 'error' : 'info';
    const notifTitle = `Booking ${status}`;
    const notifMsg = status === 'Approved'
      ? `Your booking ${booking.booking_code} for ${booking.hall_name} on ${booking.event_date} has been approved.`
      : status === 'Rejected'
        ? `Your booking ${booking.booking_code} for ${booking.hall_name} on ${booking.event_date} was rejected.${admin_notes ? ' Note: ' + admin_notes : ''}`
        : `Your booking ${booking.booking_code} status was updated to ${status}.`;

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, ?, ?, ?)
    `).run(booking.user_id, notifTitle, notifMsg, notifType);

    db.exec('COMMIT;');

    const updated = db.prepare(`
      SELECT b.*, h.name AS hall_name, h.location AS hall_location, u.full_name AS user_name, u.email AS user_email
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      JOIN users u ON u.id = b.user_id
      WHERE b.id = ?
    `).get(bookingId);

    res.json({ booking: updated });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Failed to update booking status.' });
  }
});

router.patch('/:id/cancel', requireAuth, (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const booking = db.prepare(`
      SELECT b.*, h.name AS hall_name, h.manager_id AS hall_manager_id
      FROM bookings b
      JOIN halls h ON h.id = b.hall_id
      WHERE b.id = ?
    `).get(bookingId);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    const isOwner = booking.user_id === req.user.id;
    const isHallManager = req.user.role === 'manager' && booking.hall_manager_id === req.user.id;
    if (req.user.role !== 'admin' && !isOwner && !isHallManager) {
      return res.status(403).json({ error: 'You are not authorized to cancel this booking.' });
    }
    if (booking.status === 'Rejected' || booking.status === 'Cancelled') {
      return res.status(400).json({ error: `Cannot cancel a booking that is already ${booking.status}.` });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (booking.status === 'Approved' && booking.event_date < todayStr) {
      return res.status(400).json({ error: 'Past approved events cannot be cancelled.' });
    }

    db.prepare(`
      UPDATE bookings
      SET status = 'Cancelled', admin_notes = COALESCE(NULLIF(admin_notes, ''), 'Cancelled.'), updated_at = datetime('now')
      WHERE id = ?
    `).run(bookingId);

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Booking Cancelled', ?, 'info')
    `).run(booking.user_id, `Booking ${booking.booking_code} for ${booking.hall_name} on ${booking.event_date} has been cancelled.`);

    if (booking.hall_manager_id && !isHallManager) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'Booking Cancelled', ?, 'info')
      `).run(booking.hall_manager_id, `Booking ${booking.booking_code} for ${booking.hall_name} on ${booking.event_date} was cancelled.`);
    }

    res.json({ message: 'Booking cancelled successfully.' });
  } catch (err) {
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Failed to cancel booking.' });
  }
});

module.exports = router;
