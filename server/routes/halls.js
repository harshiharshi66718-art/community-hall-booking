const express = require('express');
const multer = require('multer');
const path = require('path');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Photos are kept in the database so they survive server restarts.
function savePhotos(files = []) {
  const insert = db.prepare('INSERT INTO uploads (name, mime, data) VALUES (?, ?, ?)');
  return files.map((file) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = `hall-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    insert.run(name, file.mimetype, file.buffer);
    return `/uploads/halls/${name}`;
  });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Only JPG, PNG, and WEBP images are allowed.'));
  }
});

function formatHall(row) {
  if (!row) return null;
  let facilities = [];
  let images = [];
  try { facilities = JSON.parse(row.facilities || '[]'); } catch { facilities = []; }
  try { images = JSON.parse(row.images || '[]'); } catch { images = []; }
  return { ...row, facilities, images };
}

router.get('/', (req, res) => {
  try {
    const { search = '', availability = '', facility = '', minCapacity = '' } = req.query;
    const rows = db.prepare('SELECT * FROM halls ORDER BY id ASC').all();
    let halls = rows.map(formatHall);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      halls = halls.filter(h =>
        h.name.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.description.toLowerCase().includes(q)
      );
    }

    if (availability && availability !== 'All') {
      halls = halls.filter(h => h.availability_status === availability);
    }

    if (facility && facility !== 'All') {
      const reqFacilities = facility.split(',').map(f => f.trim().toLowerCase()).filter(Boolean);
      halls = halls.filter(h =>
        reqFacilities.every(rf => h.facilities.some(hf => hf.toLowerCase().includes(rf)))
      );
    }

    if (minCapacity && !Number.isNaN(Number(minCapacity))) {
      halls = halls.filter(h => h.capacity >= Number(minCapacity));
    }

    res.json({ halls });
  } catch (err) {
    console.error('Get halls error:', err);
    res.status(500).json({ error: 'Failed to load community halls.' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM halls WHERE id = ?').get(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }
    const approvedBookings = db.prepare(`
      SELECT id, event_date, start_time, end_time, event_title
      FROM bookings
      WHERE hall_id = ? AND status = 'Approved' AND event_date >= date('now')
      ORDER BY event_date ASC, start_time ASC
    `).all(Number(req.params.id));

    res.json({ hall: formatHall(row), upcomingApprovedSlots: approvedBookings });
  } catch (err) {
    console.error('Get hall detail error:', err);
    res.status(500).json({ error: 'Failed to load hall details.' });
  }
});

router.post('/', requireAuth, requireAdmin, upload.array('photos', 5), (req, res) => {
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
      availability_status = 'Available'
    } = req.body;

    if (!name || !location || !address || !capacity || !hourly_rate || !daily_rate || !description) {
      return res.status(400).json({ error: 'All hall fields (name, location, address, capacity, rates, description) are required.' });
    }

    let parsedFacilities = [];
    if (typeof facilities === 'string') {
      try {
        parsedFacilities = JSON.parse(facilities);
      } catch {
        parsedFacilities = facilities.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (Array.isArray(facilities)) {
      parsedFacilities = facilities;
    }

    const uploadedImages = savePhotos(req.files);
    const images = uploadedImages.length > 0 ? uploadedImages : ['/uploads/halls/grand-civic.svg'];

    const result = db.prepare(`
      INSERT INTO halls (name, location, address, capacity, hourly_rate, daily_rate, description, facilities, images, availability_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      availability_status
    );

    const created = db.prepare('SELECT * FROM halls WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ hall: formatHall(created) });
  } catch (err) {
    console.error('Create hall error:', err);
    res.status(500).json({ error: err.message || 'Failed to create hall.' });
  }
});

router.put('/:id', requireAuth, requireAdmin, upload.array('photos', 5), (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    if (!existing) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }

    const {
      name,
      location,
      address,
      capacity,
      hourly_rate,
      daily_rate,
      description,
      facilities,
      availability_status,
      existing_images
    } = req.body;

    let parsedFacilities = JSON.parse(existing.facilities || '[]');
    if (facilities !== undefined) {
      if (typeof facilities === 'string') {
        try {
          parsedFacilities = JSON.parse(facilities);
        } catch {
          parsedFacilities = facilities.split(',').map(s => s.trim()).filter(Boolean);
        }
      } else if (Array.isArray(facilities)) {
        parsedFacilities = facilities;
      }
    }

    let keptImages = JSON.parse(existing.images || '[]');
    if (existing_images !== undefined) {
      try {
        keptImages = JSON.parse(existing_images);
      } catch {
        // keep existing
      }
    }
    const uploadedImages = savePhotos(req.files);
    const finalImages = [...keptImages, ...uploadedImages];
    if (finalImages.length === 0) finalImages.push('/uploads/halls/grand-civic.svg');

    db.prepare(`
      UPDATE halls
      SET name = ?, location = ?, address = ?, capacity = ?, hourly_rate = ?, daily_rate = ?,
          description = ?, facilities = ?, images = ?, availability_status = ?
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
      hallId
    );

    const updated = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    res.json({ hall: formatHall(updated) });
  } catch (err) {
    console.error('Update hall error:', err);
    res.status(500).json({ error: err.message || 'Failed to update hall.' });
  }
});

router.patch('/:id/availability', requireAuth, requireAdmin, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const { availability_status } = req.body;
    if (!['Available', 'Maintenance', 'Unavailable'].includes(availability_status)) {
      return res.status(400).json({ error: 'Invalid availability status.' });
    }
    const existing = db.prepare('SELECT id FROM halls WHERE id = ?').get(hallId);
    if (!existing) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }
    db.prepare('UPDATE halls SET availability_status = ? WHERE id = ?').run(availability_status, hallId);
    const updated = db.prepare('SELECT * FROM halls WHERE id = ?').get(hallId);
    res.json({ hall: formatHall(updated) });
  } catch (err) {
    console.error('Availability update error:', err);
    res.status(500).json({ error: 'Failed to update hall availability.' });
  }
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  try {
    const hallId = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM halls WHERE id = ?').get(hallId);
    if (!existing) {
      return res.status(404).json({ error: 'Community hall not found.' });
    }
    db.prepare('DELETE FROM bookings WHERE hall_id = ?').run(hallId);
    db.prepare('DELETE FROM halls WHERE id = ?').run(hallId);
    res.json({ message: 'Community hall deleted successfully.' });
  } catch (err) {
    console.error('Delete hall error:', err);
    res.status(500).json({ error: 'Failed to delete hall.' });
  }
});

module.exports = router;
