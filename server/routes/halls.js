const express = require('express');
const { db } = require('../db');
const { saveFile, imageUpload } = require('../uploadStore');
const { requireAuth, requireAdmin, requireAdminOrManager } = require('../middleware/auth');

const router = express.Router();

const upload = imageUpload();

function formatHall(row) {
  if (!row) return null;
  let facilities = [];
  let images = [];
  let event_types = [];
  try { facilities = JSON.parse(row.facilities || '[]'); } catch { facilities = []; }
  try { images = JSON.parse(row.images || '[]'); } catch { images = []; }
  try { event_types = JSON.parse(row.event_types || '[]'); } catch { event_types = []; }
  return { ...row, facilities, images, event_types };
}

function assertHallOwnership(hall, user) {
  if (!hall) return { ok: false, status: 404, error: 'Community hall not found.' };
  if (user.role === 'admin') return { ok: true };
  if (user.role === 'manager' && hall.manager_id === user.id) return { ok: true };
  return { ok: false, status: 403, error: 'You do not have permission to access or modify this community hall.' };
}

router.get('/', (req, res) => {
  try {
    const { search = '', availability = '', facility = '', minCapacity = '', approvalStatus = '', includeAll = '' } = req.query;
    const rows = db.prepare(`
      SELECT h.*, u.full_name AS manager_name, u.email AS manager_email
      FROM halls h
      LEFT JOIN users u ON u.id = h.manager_id
      ORDER BY h.id ASC
    `).all();
    let halls = rows.map(formatHall);

    if (includeAll !== 'true') {
      halls = halls.filter((h) => h.approval_status === 'Approved');
    } else if (approvalStatus && approvalStatus !== 'All') {
      halls = halls.filter((h) => h.approval_status === approvalStatus);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      halls = halls.filter((h) =>
        h.name.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.description.toLowerCase().includes(q)
      );
    }

    if (availability && availability !== 'All') {
      halls = halls.filter((h) => h.availability_status === availability);
    }

    if (facility && facility !== 'All') {
      const reqFacilities = facility.split(',').map((f) => f.trim().toLowerCase()).filter(Boolean);
      halls = halls.filter((h) =>
        reqFacilities.every((rf) => h.facilities.some((hf) => hf.toLowerCase().includes(rf)))
      );
    }

    if (minCapacity && !Number.isNaN(Number(minCapacity))) {
      halls = halls.filter((h) => h.capacity >= Number(minCapacity));
    }

    res.json({ halls });
  } catch (err) {
    console.error('Get halls error:', err);
    res.status(500).json({ error: 'Failed to load community halls.' });
  }
});

router.get('/manager/mine', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM halls WHERE manager_id = ? ORDER BY id ASC').all(req.user.id);
    res.json({ halls: rows.map(formatHall) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load your community halls.' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const row = db.prepare(`
      SELECT h.*, u.full_name AS manager_name
      FROM halls h
      LEFT JOIN users u ON u.id = h.manager_id
      WHERE h.id = ?
    `).get(hallId);
    if (!row) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }
    const approvedBookings = db.prepare(`
      SELECT id, event_date, start_time, end_time, event_title
      FROM bookings
      WHERE hall_id = ? AND status = 'Approved' AND event_date >= date('now')
      ORDER BY event_date ASC, start_time ASC
    `).all(hallId);

    const blockedDates = db.prepare(`
      SELECT id, blocked_date, reason
      FROM hall_blocked_dates
      WHERE hall_id = ? AND blocked_date >= date('now')
      ORDER BY blocked_date ASC
    `).all(hallId);

    res.json({ hall: formatHall(row), upcomingApprovedSlots: approvedBookings, blockedDates });
  } catch (err) {
    console.error('Get hall detail error:', err);
    res.status(500).json({ error: 'Failed to load hall details.' });
  }
});

router.post('/', requireAuth, requireAdminOrManager, upload.array('photos', 5), (req, res) => {
  try {
    const {
      name,
      location,
      address,
      capacity,
      hourly_rate,
      daily_rate,
      description,
      facilities,
      event_types,
      contact_phone = '',
      contact_email = '',
      availability_status = 'Available'
    } = req.body;

    if (!name || !location || !address || !capacity || !hourly_rate || !daily_rate || !description) {
      return res.status(400).json({ error: 'All hall fields (name, location, address, capacity, rates, description) are required.' });
    }

    let parsedFacilities = [];
    if (typeof facilities === 'string') {
      try { parsedFacilities = JSON.parse(facilities); } catch { parsedFacilities = facilities.split(',').map((s) => s.trim()).filter(Boolean); }
    } else if (Array.isArray(facilities)) {
      parsedFacilities = facilities;
    }

    let parsedEvents = ['Community Meeting', 'Cultural Program', 'Educational Seminar'];
    if (typeof event_types === 'string') {
      try { parsedEvents = JSON.parse(event_types); } catch { parsedEvents = event_types.split(',').map((s) => s.trim()).filter(Boolean); }
    } else if (Array.isArray(event_types)) {
      parsedEvents = event_types;
    }

    const uploadedImages = (req.files || []).map((f) => saveFile(f, 'hall'));
    const images = uploadedImages.length > 0 ? uploadedImages : ['/uploads/halls/grand-civic.svg'];

    const isAdmin = req.user.role === 'admin';
    const managerId = isAdmin ? (req.body.manager_id ? Number(req.body.manager_id) : null) : req.user.id;
    const approvalStatus = isAdmin ? 'Approved' : 'Pending';

    const result = db.prepare(`
      INSERT INTO halls (
        name, location, address, capacity, hourly_rate, daily_rate, description,
        facilities, images, availability_status, manager_id, approval_status,
        contact_phone, contact_email, event_types
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name.trim(),
      location.trim(),
      address.trim(),
      Number(capacity),
      Number(hourly_rate),
      Number(daily_rate),
      description.trim(),
      JSON.stringify(parsedFacilities),
      JSON.stringify(images),
      availability_status,
      managerId,
      approvalStatus,
      contact_phone.trim(),
      contact_email.trim(),
      JSON.stringify(parsedEvents)
    );

    if (!isAdmin) {
      const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
      const notif = db.prepare("INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'New Hall Listing Request', ?, 'warning')");
      for (const a of admins) {
        notif.run(a.id, `Manager ${req.user.full_name} submitted "${name.trim()}" for listing approval.`);
      }
    }

    const created = db.prepare('SELECT * FROM halls WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ hall: formatHall(created) });
  } catch (err) {
    console.error('Create hall error:', err);
    res.status(500).json({ error: err.message || 'Failed to create hall.' });
  }
});

router.put('/:id', requireAuth, requireAdminOrManager, upload.array('photos', 5), (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    const check = assertHallOwnership(existing, req.user);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const {
      name,
      location,
      address,
      capacity,
      hourly_rate,
      daily_rate,
      description,
      facilities,
      event_types,
      contact_phone,
      contact_email,
      availability_status,
      existing_images
    } = req.body;

    let parsedFacilities = JSON.parse(existing.facilities || '[]');
    if (facilities !== undefined) {
      if (typeof facilities === 'string') {
        try { parsedFacilities = JSON.parse(facilities); } catch { parsedFacilities = facilities.split(',').map((s) => s.trim()).filter(Boolean); }
      } else if (Array.isArray(facilities)) {
        parsedFacilities = facilities;
      }
    }

    let parsedEvents = JSON.parse(existing.event_types || '[]');
    if (event_types !== undefined) {
      if (typeof event_types === 'string') {
        try { parsedEvents = JSON.parse(event_types); } catch { parsedEvents = event_types.split(',').map((s) => s.trim()).filter(Boolean); }
      } else if (Array.isArray(event_types)) {
        parsedEvents = event_types;
      }
    }

    let keptImages = JSON.parse(existing.images || '[]');
    if (existing_images !== undefined) {
      try { keptImages = JSON.parse(existing_images); } catch { /* keep */ }
    }
    const uploadedImages = (req.files || []).map((f) => saveFile(f, 'hall'));
    const finalImages = [...keptImages, ...uploadedImages];
    if (finalImages.length === 0) finalImages.push('/uploads/halls/grand-civic.svg');

    db.prepare(`
      UPDATE halls
      SET name = ?, location = ?, address = ?, capacity = ?, hourly_rate = ?, daily_rate = ?,
          description = ?, facilities = ?, images = ?, availability_status = ?,
          contact_phone = ?, contact_email = ?, event_types = ?
      WHERE id = ?
    `).run(
      (name || existing.name).trim(),
      (location || existing.location).trim(),
      (address || existing.address).trim(),
      capacity ? Number(capacity) : existing.capacity,
      hourly_rate ? Number(hourly_rate) : existing.hourly_rate,
      daily_rate ? Number(daily_rate) : existing.daily_rate,
      (description || existing.description).trim(),
      JSON.stringify(parsedFacilities),
      JSON.stringify(finalImages),
      availability_status || existing.availability_status,
      contact_phone !== undefined ? contact_phone.trim() : (existing.contact_phone || ''),
      contact_email !== undefined ? contact_email.trim() : (existing.contact_email || ''),
      JSON.stringify(parsedEvents),
      hallId
    );

    const updated = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    res.json({ hall: formatHall(updated) });
  } catch (err) {
    console.error('Update hall error:', err);
    res.status(500).json({ error: err.message || 'Failed to update hall.' });
  }
});

router.patch('/:id/availability', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const { availability_status } = req.body;
    if (!['Available', 'Maintenance', 'Unavailable'].includes(availability_status)) {
      return res.status(400).json({ error: 'Invalid availability status.' });
    }
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    const check = assertHallOwnership(existing, req.user);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    db.prepare('UPDATE halls SET availability_status = ? WHERE id = ?').run(availability_status, hallId);
    const updated = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    res.json({ hall: formatHall(updated) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update hall availability.' });
  }
});

router.patch('/:id/approval', requireAuth, requireAdmin, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const { approval_status } = req.body;
    if (!['Approved', 'Rejected', 'Pending'].includes(approval_status)) {
      return res.status(400).json({ error: 'Invalid approval status.' });
    }
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    if (!existing) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }
    db.prepare('UPDATE halls SET approval_status = ? WHERE id = ?').run(approval_status, hallId);

    if (existing.manager_id) {
      const notifType = approval_status === 'Approved' ? 'success' : approval_status === 'Rejected' ? 'error' : 'info';
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'Hall Listing ${approval_status}', ?, ?)
      `).run(
        existing.manager_id,
        `Your hall listing "${existing.name}" has been ${approval_status.toLowerCase()} by the administrator.`,
        notifType
      );
    }

    const updated = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    res.json({ hall: formatHall(updated) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update hall approval status.' });
  }
});

router.delete('/:id', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    const check = assertHallOwnership(existing, req.user);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    db.prepare('DELETE FROM halls WHERE id = ?').run(hallId);
    res.json({ message: 'Community hall deleted successfully.' });
  } catch (err) {
    console.error('Delete hall error:', err);
    res.status(500).json({ error: 'Failed to delete hall.' });
  }
});

// Availability Calendar: Blocked Dates
router.get('/:id/blocked-dates', (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const dates = db.prepare('SELECT * FROM hall_blocked_dates WHERE hall_id = ? ORDER BY blocked_date ASC').all(hallId);
    res.json({ blockedDates: dates });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load blocked dates.' });
  }
});

router.post('/:id/blocked-dates', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    const check = assertHallOwnership(existing, req.user);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const { blocked_date, reason = 'Unavailable / Maintenance' } = req.body;
    if (!blocked_date) {
      return res.status(400).json({ error: 'Date is required.' });
    }

    db.prepare('INSERT OR REPLACE INTO hall_blocked_dates (hall_id, blocked_date, reason) VALUES (?, ?, ?)')
      .run(hallId, blocked_date, reason.trim());
    const dates = db.prepare('SELECT * FROM hall_blocked_dates WHERE hall_id = ? ORDER BY blocked_date ASC').all(hallId);
    res.status(201).json({ blockedDates: dates });
  } catch (err) {
    res.status(500).json({ error: 'Failed to block date.' });
  }
});

router.delete('/:id/blocked-dates/:dateId', requireAuth, requireAdminOrManager, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    const check = assertHallOwnership(existing, req.user);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    db.prepare('DELETE FROM hall_blocked_dates WHERE id = ? AND hall_id = ?').run(Number(req.params.dateId), hallId);
    res.json({ message: 'Date unblocked.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to unblock date.' });
  }
});

module.exports = router;
