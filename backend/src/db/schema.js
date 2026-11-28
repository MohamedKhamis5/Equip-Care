import db from './connection.js';

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'User' CHECK (role IN ('User', 'Maintenance Staff', 'Admin')),
      specialization TEXT DEFAULT '',
      phone_encrypted TEXT DEFAULT '',
      country TEXT DEFAULT 'Egypt',
      city TEXT DEFAULT 'Damietta',
      street TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
      email_verified INTEGER NOT NULL DEFAULT 1,
      otp_code TEXT,
      otp_expires_at TEXT,
      registered_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      category TEXT NOT NULL,
      condition TEXT NOT NULL DEFAULT 'Good',
      brand TEXT DEFAULT '',
      model TEXT DEFAULT '',
      serial_number TEXT DEFAULT '',
      location TEXT NOT NULL,
      purchase_date TEXT DEFAULT '',
      purchase_price REAL NOT NULL DEFAULT 0,
      warranty_ends TEXT DEFAULT '',
      supplier TEXT DEFAULT '',
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Working' CHECK (status IN ('Working', 'Under repair', 'Needs repair', 'Inactive')),
      photo_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS device_passports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL UNIQUE,
      passport_code TEXT NOT NULL UNIQUE,
      share_token_hash TEXT,
      share_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_updated TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER,
      user_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      doc_type TEXT NOT NULL DEFAULT 'Invoice' CHECK (doc_type IN ('Manual', 'Warranty', 'Invoice', 'Check', 'Repair record')),
      file_path TEXT DEFAULT '',
      mime_type TEXT DEFAULT 'application/pdf',
      file_size_bytes INTEGER DEFAULT 0,
      file_size_label TEXT DEFAULT '1.0 MB',
      invoice_number TEXT DEFAULT '',
      supplier TEXT DEFAULT '',
      invoice_date TEXT DEFAULT '',
      total_amount TEXT DEFAULT '',
      extracted_serial TEXT DEFAULT '',
      extracted_warranty_ends TEXT DEFAULT '',
      ocr_raw_text TEXT DEFAULT '',
      ocr_confirmed INTEGER NOT NULL DEFAULT 1,
      uploaded_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS maintenance_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      device_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      assigned_staff_id INTEGER,
      admin_id INTEGER,
      problem_title TEXT NOT NULL,
      problem_type TEXT NOT NULL DEFAULT 'Hardware',
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
      problem_description TEXT NOT NULL,
      location TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'Assigned', 'In progress', 'Planned', 'Completed', 'Closed')),
      cause TEXT DEFAULT '',
      work_done TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      repair_cost REAL NOT NULL DEFAULT 0,
      time_spent_hours REAL NOT NULL DEFAULT 0,
      finish_date TEXT DEFAULT '',
      expected_date TEXT DEFAULT '',
      submitted_at TEXT NOT NULL,
      submitted_time TEXT DEFAULT '9:00 AM',
      assigned_at TEXT DEFAULT '',
      started_at TEXT DEFAULT '',
      completed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_staff_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS request_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size_label TEXT DEFAULT '320 KB',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (request_id) REFERENCES maintenance_requests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS request_updates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      author_id INTEGER,
      author_name TEXT NOT NULL,
      message TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (request_id) REFERENCES maintenance_requests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS maintenance_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      request_id INTEGER,
      technician_id INTEGER,
      technician_name TEXT NOT NULL,
      maintenance_date TEXT NOT NULL,
      problem TEXT NOT NULL,
      cause TEXT DEFAULT '',
      repair_done TEXT NOT NULL,
      repair_cost REAL NOT NULL DEFAULT 0,
      duration_hours REAL NOT NULL DEFAULT 1.5,
      status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Fixed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
      FOREIGN KEY (request_id) REFERENCES maintenance_requests(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      device_id INTEGER,
      request_id INTEGER,
      notification_type TEXT NOT NULL CHECK (notification_type IN ('Update', 'Assignment', 'Warranty', 'Confirmation', 'Reminder')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      ref_label TEXT DEFAULT '',
      date_group TEXT DEFAULT 'TODAY',
      time_label TEXT DEFAULT 'Just now',
      delivery_status TEXT NOT NULL DEFAULT 'Delivered' CHECK (delivery_status IN ('Pending', 'Delivered', 'Failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      max_retries INTEGER NOT NULL DEFAULT 3,
      next_retry_at TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL,
      FOREIGN KEY (request_id) REFERENCES maintenance_requests(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS system_problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      problem_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Device',
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
      status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Checking', 'Working on it', 'Fixed', 'Closed')),
      source TEXT NOT NULL DEFAULT 'User report',
      reported_by_id INTEGER,
      reported_at TEXT NOT NULL,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
