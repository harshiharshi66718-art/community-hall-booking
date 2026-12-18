const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const { db } = require('./db');

// Uploaded files are kept in the database, because the host erases its disk on every restart.
function saveFile(file, prefix) {
  const ext = path.extname(file.originalname).toLowerCase() || '.png';
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  db.prepare('INSERT INTO uploads (name, mime, data) VALUES (?, ?, ?)').run(name, file.mimetype, file.buffer);
  return `/uploads/halls/${name}`;
}

function imageUpload() {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) cb(null, true);
      else cb(new Error('Only JPG, PNG, and WEBP images are allowed.'));
    }
  });
}

// Photos plus one verification document (image or PDF).
function registrationUpload() {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const allowed = file.fieldname === 'photos' ? ['.jpg', '.jpeg', '.png', '.webp'] : ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
      if (allowed.includes(ext)) cb(null, true);
      else cb(new Error(file.fieldname === 'photos' ? 'Only JPG, PNG, and WEBP images are allowed.' : 'Verification document must be a PDF, JPG, PNG, or WEBP file.'));
    }
  });
}

module.exports = { saveFile, imageUpload, registrationUpload };
