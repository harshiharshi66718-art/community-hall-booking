const { openDatabase } = require('./database');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'community_hall.db');
const db = openDatabase(DB_PATH);
const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      organization TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin', 'manager')),
      account_status TEXT NOT NULL DEFAULT 'Active' CHECK(account_status IN ('Active', 'Pending', 'Rejected', 'Deactivated')),
      verification_doc TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS halls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      address TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      hourly_rate REAL NOT NULL,
      daily_rate REAL NOT NULL,
      description TEXT NOT NULL,
      facilities TEXT NOT NULL,
      images TEXT NOT NULL,
      availability_status TEXT NOT NULL DEFAULT 'Available' CHECK(availability_status IN ('Available', 'Maintenance', 'Unavailable')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      event_title TEXT NOT NULL,
      event_purpose TEXT NOT NULL,
      event_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      expected_guests INTEGER NOT NULL,
      special_requirements TEXT DEFAULT '',
      total_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info' CHECK(type IN ('info', 'success', 'warning', 'error')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS uploads (
      name TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data BLOB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hall_blocked_dates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      blocked_date TEXT NOT NULL,
      reason TEXT DEFAULT 'Blocked by manager',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(hall_id, blocked_date)
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      reply TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Replied')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      replied_at TEXT
    );
  `);
}


function runMigrations() {
  // 1. Upgrade users table if account_status column is missing (preserves all existing rows & IDs)
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('account_status')) {
    // Dropping the old users table can wipe tables that point to it when the database keeps
    // foreign keys switched on, so keep copies and put anything missing back afterwards.
    db.exec(`
      DROP TABLE IF EXISTS bookings_backup;
      DROP TABLE IF EXISTS notifications_backup;
      CREATE TABLE bookings_backup AS SELECT * FROM bookings;
      CREATE TABLE notifications_backup AS SELECT * FROM notifications;
    `);
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        organization TEXT DEFAULT '',
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin', 'manager')),
        account_status TEXT NOT NULL DEFAULT 'Active' CHECK(account_status IN ('Active', 'Pending', 'Rejected', 'Deactivated')),
        verification_doc TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users_new (id, full_name, email, phone, organization, password_hash, role, account_status, created_at)
      SELECT id, full_name, email, phone, organization, password_hash, role, 'Active', created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
      PRAGMA foreign_keys = ON;
    `);
    db.exec(`
      INSERT OR IGNORE INTO bookings SELECT * FROM bookings_backup;
      INSERT OR IGNORE INTO notifications SELECT * FROM notifications_backup;
      DROP TABLE bookings_backup;
      DROP TABLE notifications_backup;
    `);
  }

  // 2. Add new columns to halls if missing
  const hallCols = db.prepare('PRAGMA table_info(halls)').all().map((c) => c.name);
  if (!hallCols.includes('manager_id')) {
    db.exec('ALTER TABLE halls ADD COLUMN manager_id INTEGER REFERENCES users(id) ON DELETE SET NULL;');
  }
  if (!hallCols.includes('approval_status')) {
    db.exec("ALTER TABLE halls ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'Approved';");
  }
  if (!hallCols.includes('contact_phone')) {
    db.exec("ALTER TABLE halls ADD COLUMN contact_phone TEXT DEFAULT '';");
  }
  if (!hallCols.includes('contact_email')) {
    db.exec("ALTER TABLE halls ADD COLUMN contact_email TEXT DEFAULT '';");
  }
  if (!hallCols.includes('event_types')) {
    db.exec("ALTER TABLE halls ADD COLUMN event_types TEXT NOT NULL DEFAULT '[\"Community Meeting\",\"Cultural Program\",\"Educational Seminar\",\"Workshop / Training\"]';");
  }

  // 3. Add payment_status to bookings if missing
  const bookingCols = db.prepare('PRAGMA table_info(bookings)').all().map((c) => c.name);
  if (!bookingCols.includes('payment_status')) {
    db.exec("ALTER TABLE bookings ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'Pending';");
    db.exec("UPDATE bookings SET payment_status = 'Paid' WHERE status = 'Approved';");
  }

  // 4. Create indexes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_halls_manager_id ON halls(manager_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_hall_id ON bookings(hall_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_enquiries_hall_id ON enquiries(hall_id);
    CREATE INDEX IF NOT EXISTS idx_blocked_dates_hall_date ON hall_blocked_dates(hall_id, blocked_date);
  `);

}

// Local testing only: a demo manager (never created on the live site).
function seedDemoManager() {
  if (isProduction) return;
  const existingManager = db.prepare("SELECT id FROM users WHERE role = 'manager' LIMIT 1").get();
  if (!existingManager) {
    const mgrHash = bcrypt.hashSync('Manager@123', 10);
    const mgrRes = db.prepare(`
      INSERT INTO users (full_name, email, phone, organization, password_hash, role, account_status)
      VALUES (?, ?, ?, ?, ?, 'manager', 'Active')
    `).run('Vikram Rao', 'manager@civicspace.org', '+91 98800 55443', 'Emerald Pavilion Management', mgrHash);
    const mgrId = Number(mgrRes.lastInsertRowid);
    db.prepare("UPDATE halls SET manager_id = ? WHERE name = 'Emerald Pavilion Hall' AND manager_id IS NULL").run(mgrId);
  }
}


function createHallSvg(filename, title, subtitle, accentColor, bgStart, bgEnd, styleVariant) {
  const motifs = {
    auditorium: `
      <rect x="140" y="130" width="520" height="230" rx="14" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <path d="M180 310 Q400 220 620 310" fill="none" stroke="${accentColor}" stroke-width="4" opacity="0.9"/>
      <path d="M210 335 Q400 260 590 335" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.5"/>
      <rect x="290" y="160" width="220" height="80" rx="8" fill="rgba(255,255,255,0.14)" stroke="${accentColor}" stroke-width="2"/>
      <circle cx="240" cy="185" r="14" fill="${accentColor}" opacity="0.65"/>
      <circle cx="560" cy="185" r="14" fill="${accentColor}" opacity="0.65"/>
    `,
    pavilion: `
      <polygon points="150,210 400,115 650,210" fill="rgba(255,255,255,0.12)" stroke="${accentColor}" stroke-width="3"/>
      <rect x="180" y="210" width="440" height="145" rx="6" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>
      <rect x="220" y="235" width="75" height="120" rx="4" fill="rgba(255,255,255,0.16)"/>
      <rect x="362" y="235" width="76" height="120" rx="4" fill="${accentColor}" opacity="0.35"/>
      <rect x="505" y="235" width="75" height="120" rx="4" fill="rgba(255,255,255,0.16)"/>
    `,
    conference: `
      <rect x="130" y="140" width="540" height="220" rx="12" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
      <ellipse cx="400" cy="270" rx="170" ry="44" fill="rgba(255,255,255,0.15)" stroke="${accentColor}" stroke-width="2.5"/>
      <rect x="260" y="165" width="280" height="58" rx="6" fill="rgba(15,41,66,0.65)" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>
      <circle cx="230" cy="270" r="10" fill="${accentColor}"/>
      <circle cx="570" cy="270" r="10" fill="${accentColor}"/>
    `,
    banquet: `
      <rect x="150" y="135" width="500" height="225" rx="16" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
      <circle cx="270" cy="255" r="46" fill="rgba(255,255,255,0.14)" stroke="${accentColor}" stroke-width="2.5"/>
      <circle cx="400" cy="255" r="46" fill="rgba(255,255,255,0.14)" stroke="${accentColor}" stroke-width="2.5"/>
      <circle cx="530" cy="255" r="46" fill="rgba(255,255,255,0.14)" stroke="${accentColor}" stroke-width="2.5"/>
      <path d="M230 175 L400 150 L570 175" fill="none" stroke="${accentColor}" stroke-width="3"/>
    `,
    cultural: `
      <path d="M160 350 L160 200 Q400 105 640 200 L640 350 Z" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.26)" stroke-width="2"/>
      <path d="M230 350 L230 230 Q400 165 570 230 L570 350 Z" fill="rgba(20,184,166,0.18)" stroke="${accentColor}" stroke-width="2.5"/>
      <rect x="355" y="255" width="90" height="95" rx="45" fill="rgba(255,255,255,0.2)"/>
    `,
    garden: `
      <rect x="140" y="150" width="520" height="205" rx="14" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <line x1="250" y1="150" x2="250" y2="355" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <line x1="400" y1="150" x2="400" y2="355" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <line x1="550" y1="150" x2="550" y2="355" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <circle cx="210" cy="300" r="28" fill="${accentColor}" opacity="0.45"/>
      <circle cx="590" cy="300" r="28" fill="${accentColor}" opacity="0.45"/>
      <rect x="285" y="230" width="230" height="95" rx="8" fill="rgba(255,255,255,0.15)" stroke="${accentColor}" stroke-width="2"/>
    `
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" width="800" height="480">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="800" height="480" fill="url(#bg)"/>
  <rect width="800" height="480" fill="url(#grid)"/>
  <circle cx="690" cy="95" r="140" fill="${accentColor}" opacity="0.12"/>
  <circle cx="110" cy="400" r="160" fill="${accentColor}" opacity="0.08"/>
  ${motifs[styleVariant] || motifs.auditorium}
  <rect x="48" y="388" width="704" height="62" rx="10" fill="rgba(9,26,44,0.72)" stroke="rgba(255,255,255,0.14)"/>
  <text x="72" y="416" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">${title}</text>
  <text x="72" y="438" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="13" font-weight="500" fill="#99F6E4">${subtitle}</text>
</svg>`;

  db.prepare('INSERT OR REPLACE INTO uploads (name, mime, data) VALUES (?, ?, ?)')
    .run(filename, 'image/svg+xml', Buffer.from(svg, 'utf8'));
  return `/uploads/halls/${filename}`;
}

// The sample hall pictures live in the database too, so they come back after every restart.
function ensureSampleImages() {
  const samples = [
    ['grand-civic.svg', 'Grand Civic Auditorium', 'Downtown Civic Center • 450 Guests', '#14B8A6', '#0F2942', '#1B3B5A', 'auditorium'],
    ['emerald-pavilion.svg', 'Emerald Pavilion Hall', 'Northpark Community Zone • 220 Guests', '#2DD4BF', '#0D3B4C', '#0F2942', 'pavilion'],
    ['sapphire-summit.svg', 'Sapphire Executive Summit Room', 'Tech Corridor • 90 Guests', '#38BDF8', '#0F2942', '#1E3A5F', 'conference'],
    ['harborview-banquet.svg', 'Harborview Banquet & Reception Hall', 'Eastside Waterfront • 320 Guests', '#14B8A6', '#102A43', '#243B53', 'banquet'],
    ['heritage-cultural.svg', 'Heritage Cultural Amphitheater', 'Old Town Square • 180 Guests', '#5EEAD4', '#162D4C', '#0F2942', 'cultural'],
    ['westgate-commons.svg', 'Westgate Community Commons', 'Westgate Suburb • 140 Guests', '#94A3B8', '#1E293B', '#0F2942', 'garden']
  ];
  const have = new Set(db.prepare('SELECT name FROM uploads WHERE name LIKE ?').all('%.svg').map((r) => r.name));
  for (const sample of samples) {
    if (!have.has(sample[0])) createHallSvg(...sample);
  }
}

function seedDatabase() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const hallCount = db.prepare('SELECT COUNT(*) AS count FROM halls').get().count;
  if (userCount > 0 && hallCount > 0) return;

  let adminId, user1Id, user2Id;
  if (userCount === 0 && isProduction) {
    // Live site: only your own admin account, no sample users.
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || password.length < 10) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) before the first start.');
    }
    db.prepare(`
      INSERT INTO users (full_name, email, phone, organization, password_hash, role)
      VALUES (?, ?, ?, ?, ?, 'admin')
    `).run('Administrator', email, '-', '', bcrypt.hashSync(password, 10));
  } else if (userCount === 0) {
    const adminHash = bcrypt.hashSync('Admin@123', 10);
    const userHash = bcrypt.hashSync('User@123', 10);

    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, phone, organization, password_hash, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const adminRes = insertUser.run('Demo Admin', 'admin@example.com', '+91 98200 11223', 'Municipal Civic Authority', adminHash, 'admin');
    const user1Res = insertUser.run('Aarav Sharma', 'aarav.sharma@example.com', '+91 98111 45678', 'Greenfield Residents Welfare Assoc.', userHash, 'user');
    const user2Res = insertUser.run('Priya Nair', 'priya.nair@example.com', '+91 98450 98765', 'Horizon Cultural Society', userHash, 'user');

    adminId = Number(adminRes.lastInsertRowid);
    user1Id = Number(user1Res.lastInsertRowid);
    user2Id = Number(user2Res.lastInsertRowid);
  } else {
    adminId = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get()?.id || 1;
    const regularUsers = db.prepare("SELECT id FROM users WHERE role = 'user' ORDER BY id ASC LIMIT 2").all();
    user1Id = regularUsers[0]?.id || adminId;
    user2Id = regularUsers[1]?.id || user1Id;
  }

  if (hallCount > 0) return;

  const hallsData = [
    {
      name: 'Grand Civic Auditorium',
      location: 'Downtown Civic Center',
      address: '14 Heritage Boulevard, Downtown District',
      capacity: 450,
      hourly_rate: 3500,
      daily_rate: 24000,
      description: 'Flagship multi-purpose civic auditorium featuring tiered acoustic seating, a full proscenium stage, dual 4K projection screens, and dedicated green rooms for conferences, town halls, and cultural performances.',
      facilities: ['Central AC', '4K Projector', 'Line-Array Audio', 'Stage Lighting', 'Wi-Fi', 'Valet Parking', 'Green Rooms', 'Wheelchair Access'],
      img: createHallSvg('grand-civic.svg', 'Grand Civic Auditorium', 'Downtown Civic Center • 450 Guests', '#14B8A6', '#0F2942', '#1B3B5A', 'auditorium'),
      status: 'Available'
    },
    {
      name: 'Emerald Pavilion Hall',
      location: 'Northpark Community Zone',
      address: '88 Parkview Avenue, Northpark',
      capacity: 220,
      hourly_rate: 2200,
      daily_rate: 15000,
      description: 'Bright, column-free community pavilion overlooking the Northpark botanical gardens. Ideal for neighborhood assemblies, workshops, exhibitions, and family celebrations.',
      facilities: ['Central AC', 'Sound System', 'Wi-Fi', 'Catering Pantry', 'Parking', 'Garden Terrace'],
      img: createHallSvg('emerald-pavilion.svg', 'Emerald Pavilion Hall', 'Northpark Community Zone • 220 Guests', '#2DD4BF', '#0D3B4C', '#0F2942', 'pavilion'),
      status: 'Available'
    },
    {
      name: 'Sapphire Executive Summit Room',
      location: 'Tech Corridor',
      address: '210 Innovation Way, Suite 2B',
      capacity: 90,
      hourly_rate: 1800,
      daily_rate: 12000,
      description: 'Modern executive boardroom and seminar hall equipped with high-speed fiber internet, wireless presentation hubs, acoustic paneling, and ergonomic modular seating.',
      facilities: ['Central AC', '4K Projector', 'Video Conferencing', 'High-Speed Wi-Fi', 'Whiteboard Wall', 'Coffee Lounge'],
      img: createHallSvg('sapphire-summit.svg', 'Sapphire Executive Summit Room', 'Tech Corridor • 90 Guests', '#38BDF8', '#0F2942', '#1E3A5F', 'conference'),
      status: 'Available'
    },
    {
      name: 'Harborview Banquet & Reception Hall',
      location: 'Eastside Waterfront',
      address: '5 Marina Promenade, Eastside',
      capacity: 320,
      hourly_rate: 3000,
      daily_rate: 21000,
      description: 'Elegant waterfront reception hall with panoramic floor-to-ceiling windows, customizable ambient lighting, commercial warming kitchen, and spacious foyer.',
      facilities: ['Central AC', 'Stage', 'Catering Kitchen', 'Sound System', 'Parking', 'Wheelchair Access', 'Bridal/VIP Suite'],
      img: createHallSvg('harborview-banquet.svg', 'Harborview Banquet & Reception Hall', 'Eastside Waterfront • 320 Guests', '#14B8A6', '#102A43', '#243B53', 'banquet'),
      status: 'Available'
    },
    {
      name: 'Heritage Cultural Amphitheater',
      location: 'Old Town Square',
      address: '32 Artisan Lane, Old Town',
      capacity: 180,
      hourly_rate: 2000,
      daily_rate: 13500,
      description: 'Warm, acoustically tuned cultural hall designed for music recitals, theater rehearsals, literary festivals, and community awards ceremonies.',
      facilities: ['Stage Lighting', 'Sound System', 'Green Rooms', 'Wi-Fi', 'Wheelchair Access'],
      img: createHallSvg('heritage-cultural.svg', 'Heritage Cultural Amphitheater', 'Old Town Square • 180 Guests', '#5EEAD4', '#162D4C', '#0F2942', 'cultural'),
      status: 'Available'
    },
    {
      name: 'Westgate Community Commons',
      location: 'Westgate Suburb',
      address: '415 Oakridge Road, Westgate',
      capacity: 140,
      hourly_rate: 1500,
      daily_rate: 10000,
      description: 'Versatile neighborhood hall undergoing scheduled HVAC modernization. Available for future planning once maintenance concludes.',
      facilities: ['Projector', 'Wi-Fi', 'Parking', 'Catering Pantry', 'Wheelchair Access'],
      img: createHallSvg('westgate-commons.svg', 'Westgate Community Commons', 'Westgate Suburb • 140 Guests', '#94A3B8', '#1E293B', '#0F2942', 'garden'),
      status: 'Maintenance'
    }
  ];

  const insertHall = db.prepare(`
    INSERT INTO halls (name, location, address, capacity, hourly_rate, daily_rate, description, facilities, images, availability_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const hallIds = [];
  for (const h of hallsData) {
    const res = insertHall.run(
      h.name, h.location, h.address, h.capacity, h.hourly_rate, h.daily_rate,
      h.description, JSON.stringify(h.facilities), JSON.stringify([h.img]), h.status
    );
    hallIds.push(Number(res.lastInsertRowid));
  }

  if (isProduction) return; // no sample bookings on the live site

  const insertBooking = db.prepare(`
    INSERT INTO bookings (booking_code, user_id, hall_id, event_title, event_purpose, event_date, start_time, end_time, expected_guests, special_requirements, total_amount, status, admin_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const bookingsSeed = [
    ['BK-2026-1001', user1Id, hallIds[0], 'Annual Neighborhood General Assembly', 'Community Meeting', '2026-12-05', '10:00', '14:00', 280, 'Need 4 wireless microphones and podium', 14000, 'Approved', 'Confirmed. Sound technician assigned.'],
    ['BK-2026-1002', user2Id, hallIds[1], 'Winter Classical Music Evening', 'Cultural Program', '2026-12-08', '17:00', '21:00', 180, 'Stage risers and warm ambient lighting', 8800, 'Approved', 'Approved with complimentary rehearsal access at 15:30.'],
    ['BK-2026-1003', user1Id, hallIds[2], 'Civic Digital Literacy Workshop', 'Educational Seminar', '2026-12-12', '09:00', '13:00', 65, 'High-speed Wi-Fi and 2 whiteboards', 7200, 'Pending', ''],
    ['BK-2026-1004', user2Id, hallIds[3], 'Charity Fundraising Gala', 'Fundraiser / Banquet', '2026-12-15', '18:00', '22:30', 260, 'Round banquet tables for 260 guests', 13500, 'Pending', ''],
    ['BK-2026-1005', user1Id, hallIds[4], 'Youth Drama Festival Rehearsal', 'Cultural Program', '2026-12-18', '14:00', '18:00', 120, 'Basic stage wash lights', 8000, 'Pending', ''],
    ['BK-2026-1006', user2Id, hallIds[0], 'Regional Tech Innovation Expo', 'Conference / Expo', '2026-11-20', '09:00', '17:00', 400, 'Full AV setup and registration desks', 24000, 'Approved', 'Completed successfully.'],
    ['BK-2026-1007', user1Id, hallIds[3], 'Late-Night Private Concert', 'Social Gathering', '2026-12-01', '20:00', '23:30', 300, 'High-decibel DJ rig', 10500, 'Rejected', 'Rejected due to municipal noise ordinance after 22:30 in waterfront zone.'],
    ['BK-2026-1008', user2Id, hallIds[2], 'Board Planning Retreat', 'Corporate / NGO Meeting', '2026-11-14', '10:00', '15:00', 40, 'Coffee service', 9000, 'Cancelled', 'Cancelled by organizer 5 days prior.']
  ];

  for (const b of bookingsSeed) {
    insertBooking.run(...b);
  }

  const insertNotification = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, is_read)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertNotification.run(user1Id, 'Booking Approved', 'Your booking BK-2026-1001 for Grand Civic Auditorium on 2026-12-05 has been approved.', 'success', 0);
  insertNotification.run(user1Id, 'Booking Rejected', 'Your request BK-2026-1007 for Harborview Banquet & Reception Hall was declined. Check admin notes.', 'error', 0);
  insertNotification.run(user2Id, 'Booking Approved', 'Your booking BK-2026-1002 for Emerald Pavilion Hall on 2026-12-08 is confirmed.', 'success', 0);
  insertNotification.run(adminId, 'New Pending Requests', 'There are 3 pending community hall booking requests awaiting review.', 'warning', 0);
}

function convertLegacyRatesToINR() {
  const lowRateHall = db.prepare('SELECT id FROM halls WHERE hourly_rate < 500 LIMIT 1').get();
  if (!lowRateHall) return;

  const hallRates = [
    ['Grand Civic Auditorium', 3500, 24000],
    ['Emerald Pavilion Hall', 2200, 15000],
    ['Sapphire Executive Summit Room', 1800, 12000],
    ['Harborview Banquet & Reception Hall', 3000, 21000],
    ['Heritage Cultural Amphitheater', 2000, 13500],
    ['Westgate Community Commons', 1500, 10000]
  ];
  const updHall = db.prepare('UPDATE halls SET hourly_rate = ?, daily_rate = ? WHERE name = ? AND hourly_rate < 500');
  for (const [name, hr, dr] of hallRates) {
    updHall.run(hr, dr, name);
  }

  const bookingTotals = [
    ['BK-2026-1001', 14000],
    ['BK-2026-1002', 8800],
    ['BK-2026-1003', 7200],
    ['BK-2026-1004', 13500],
    ['BK-2026-1005', 8000],
    ['BK-2026-1006', 24000],
    ['BK-2026-1007', 10500],
    ['BK-2026-1008', 9000]
  ];
  const updBooking = db.prepare('UPDATE bookings SET total_amount = ? WHERE booking_code = ? AND total_amount < 1000');
  for (const [code, amt] of bookingTotals) {
    updBooking.run(amt, code);
  }
}

// On the live site, the admin login always matches ADMIN_EMAIL and ADMIN_PASSWORD,
// so changing them in the host's settings and redeploying resets it.
function syncAdminAccount() {
  if (!isProduction) return;
  // Ignore spaces or quotes accidentally pasted around the values.
  const tidy = (value = '') => value.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
  const email = tidy(process.env.ADMIN_EMAIL).toLowerCase();
  const password = tidy(process.env.ADMIN_PASSWORD);
  if (!email) {
    console.log('ADMIN CHECK: ADMIN_EMAIL is missing, so the admin login was not updated.');
    return;
  }
  if (password.length < 10) {
    console.log(`ADMIN CHECK: ADMIN_PASSWORD has ${password.length} characters but needs at least 10, so the admin login was not updated.`);
    return;
  }

  const existing = db.prepare('SELECT id, password_hash, role FROM users WHERE email = ?').get(email);
  const ready = `ADMIN CHECK: sign in with ${email} and your ADMIN_PASSWORD (${password.length} characters).`;
  if (existing && existing.role === 'admin' && bcrypt.compareSync(password, existing.password_hash)) {
    console.log(ready);
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  if (existing) {
    db.prepare("UPDATE users SET password_hash = ?, role = 'admin', account_status = 'Active' WHERE id = ?").run(hash, existing.id);
  } else {
    db.prepare(`
      INSERT INTO users (full_name, email, phone, organization, password_hash, role)
      VALUES (?, ?, ?, ?, ?, 'admin')
    `).run('Administrator', email, '-', '', hash);
  }
  console.log(ready);
}

initSchema();
runMigrations();
seedDatabase();
seedDemoManager();
ensureSampleImages();
syncAdminAccount();
convertLegacyRatesToINR();

module.exports = { db };
