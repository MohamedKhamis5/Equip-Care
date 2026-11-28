import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import db from './connection.js';
import { initSchema } from './schema.js';
import { encryptSensitive } from '../utils/crypto.js';
import { uploadsDir, ensureStorageDirs } from '../config/paths.js';

function createSamplePdf(filename, title, lines = []) {
  ensureStorageDirs();
  const target = path.join(uploadsDir, filename);
  if (fs.existsSync(target)) return `/uploads/${filename}`;

  return new Promise((resolve) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const stream = fs.createWriteStream(target);
    doc.pipe(stream);

    doc.rect(0, 0, doc.page.width, 76).fill('#11958F');
    doc.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold').text('EquipCare Document Archive', 48, 26);
    doc.fillColor('#172524').fontSize(16).font('Helvetica-Bold').text(title, 48, 102);

    let y = 138;
    for (const line of lines) {
      doc.fillColor('#43504F').fontSize(11).font('Helvetica').text(line, 48, y);
      y += 20;
    }

    doc.end();
    stream.on('finish', () => resolve(`/uploads/${filename}`));
  });
}

export async function seedDatabase(force = false) {
  initSchema();

  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existing.count > 0 && !force) {
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM request_updates;
      DELETE FROM request_attachments;
      DELETE FROM maintenance_history;
      DELETE FROM notifications;
      DELETE FROM maintenance_requests;
      DELETE FROM documents;
      DELETE FROM device_passports;
      DELETE FROM devices;
      DELETE FROM system_problems;
      DELETE FROM users;
    `);
  }

  // Generate sample PDF assets
  const manualUrl = await createSamplePdf('sample-user-manual-printer.pdf', 'User Manual — HP LaserJet Pro M404', [
    'Equipment: HP LaserJet Pro M404 monochrome laser printer',
    'Serial Number: HP-2023-00184',
    'Location: Main Office',
    'Safety & Maintenance Schedule: Inspect paper rollers every 6 months.',
  ]);
  const warrantyUrl = await createSamplePdf('sample-warranty-certificate.pdf', 'Warranty Certificate — EquipCare', [
    'Manufacturer: HP Inc.',
    'Model: LaserJet Pro M404',
    'Serial Number: HP-2023-00184',
    'Purchase Date: February 02, 2023',
    'Valid Until: February 02, 2026',
  ]);
  const invoiceUrl = await createSamplePdf('sample-purchase-invoice-printer.pdf', 'INVOICE # MO-230184 — Metro Office Supply', [
    'Supplier: Metro Office Supply',
    'Invoice Number: MO-230184',
    'Invoice Date: 02 / 02 / 2023',
    'Device: HP LaserJet Pro M404 Printer',
    'Serial Number: HP-2023-00184',
    'Total Amount: $20,940.50',
  ]);
  const safetyUrl = await createSamplePdf('sample-safety-check-report.pdf', 'Safety Check Report — Coffee Machine', [
    'Device: Coffee Machine (ID 004)',
    'Location: Hotel Lobby',
    'Check Result: Pressure valve & heating coil inspection report.',
  ]);
  const serviceListUrl = await createSamplePdf('sample-ac-service-list.pdf', 'Air Conditioner Service List', [
    'Device: Air Conditioner (ID 005)',
    'Location: Meeting Room 2',
    'Checklist: Filter cleaning, refrigerant pressure test, thermostat calibration.',
  ]);

  const passwordHash = await bcrypt.hash('EquipCare123!', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, specialization, phone_encrypted, status, email_verified, registered_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const mohamedId = insertUser.run('Mohamed Hassan', 'mohamed.hassan@northfield.com', passwordHash, 'User', '', encryptSensitive('+201001112233'), 'Active', 'Jan 12, 2024').lastInsertRowid;
  const omarId = insertUser.run('Omar Khalil', 'omar.khalil@northfield.com', passwordHash, 'Maintenance Staff', 'TVs, electronics', encryptSensitive('+201002223344'), 'Active', 'Feb 03, 2024').lastInsertRowid;
  const ahmedId = insertUser.run('Ahmed Mansour', 'ahmed.mansour@northfield.com', passwordHash, 'Admin', 'System Administrator', encryptSensitive('+201003334455'), 'Active', 'Nov 21, 2023').lastInsertRowid;
  const youssefId = insertUser.run('Youssef Nasser', 'youssef.nasser@northfield.com', passwordHash, 'Maintenance Staff', 'Air conditioning, cooling', encryptSensitive('+201004445566'), 'Active', 'Mar 18, 2024').lastInsertRowid;
  insertUser.run('Mahmoud Saleh', 'mahmoud.saleh@northfield.com', passwordHash, 'User', '', encryptSensitive('+201005556677'), 'Inactive', 'May 09, 2024');
  const amrId = insertUser.run('Amr Ibrahim', 'amr.ibrahim@northfield.com', passwordHash, 'Maintenance Staff', 'Office devices, printers', encryptSensitive('+201006667788'), 'Active', 'Apr 10, 2025').lastInsertRowid;
  const osamaId = insertUser.run('Osama Rahman', 'osama.rahman@northfield.com', passwordHash, 'User', '', encryptSensitive('+201007778899'), 'Active', 'Aug 27, 2024').lastInsertRowid;
  const aliId = insertUser.run('Ali Farouk', 'ali.farouk@northfield.com', passwordHash, 'Maintenance Staff', 'Home appliances', encryptSensitive('+201008889900'), 'Active', 'Jun 14, 2024').lastInsertRowid;

  const insertDevice = db.prepare(`
    INSERT INTO devices (device_code, user_id, name, subtitle, category, condition, brand, model, serial_number, location, purchase_date, purchase_price, warranty_ends, supplier, description, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPassport = db.prepare(`
    INSERT INTO device_passports (device_id, passport_code) VALUES (?, ?)
  `);

  const d1 = insertDevice.run(
    'ID 001', mohamedId, 'Printer', 'HP LaserJet Pro M404 monochrome laser printer',
    'Office devices', 'Excellent', 'HP', 'LaserJet Pro M404', 'HP-2023-00184',
    'Main Office', '2023-02-02', 18450, '2026-02-02', 'Metro Office Supply',
    'Primary monochrome office laser printer supporting duplex high-speed printing.', 'Working'
  ).lastInsertRowid;
  insertPassport.run(d1, 'PSP-001');

  const d2 = insertDevice.run(
    'ID 002', mohamedId, 'Refrigerator', 'Commercial stainless double-door kitchen refrigerator',
    'Kitchen devices', 'Poor', 'LG', 'ProCool Commercial 900', 'LG-2022-44019',
    'Hotel Kitchen', '2022-04-14', 41785, '2025-04-14', 'Arctic Systems Ltd',
    'Main kitchen cold storage unit with frequent compressor & fan repairs.', 'Under repair'
  ).lastInsertRowid;
  insertPassport.run(d2, 'PSP-002');

  const d3 = insertDevice.run(
    'ID 003', mohamedId, 'Washing Machine', 'Heavy-duty commercial front-load washer',
    'Home appliances', 'Fair', 'Bosch', 'Serie 8 Industrial', 'BS-2024-88210',
    'Laundry Room', '2024-01-20', 14200, '2027-01-20', 'EuroAppliance Co.',
    'Commercial laundry washer handling daily linen cycles.', 'Working'
  ).lastInsertRowid;
  insertPassport.run(d3, 'PSP-003');

  const d4 = insertDevice.run(
    'ID 004', mohamedId, 'Coffee Machine', 'Automatic dual-boiler espresso station',
    'Kitchen devices', 'Good', 'DeLonghi', 'Magnifica Pro X2', 'DL-2023-31002',
    'Hotel Lobby', '2023-06-11', 6400, '2025-06-11', 'Hospitality Gear',
    'Guest lobby beverage station.', 'Needs repair'
  ).lastInsertRowid;
  insertPassport.run(d4, 'PSP-004');

  const d5 = insertDevice.run(
    'ID 005', mohamedId, 'Air Conditioner', 'Inverter split HVAC unit 24,000 BTU',
    'Cooling systems', 'Good', 'Carrier', 'Optima Inverter 24K', 'CR-2022-19404',
    'Meeting Room 2', '2022-03-31', 9800, '2025-03-31', 'CoolAir Distributors',
    'Conference wing climate control unit.', 'Working'
  ).lastInsertRowid;
  insertPassport.run(d5, 'PSP-005');

  const d6 = insertDevice.run(
    'ID 006', mohamedId, 'TV', '65-inch 4K Commercial Hospitality Smart TV',
    'Electronics', 'Fair', 'Samsung', 'HG65AU800 Hospitality', 'TV-2021-00417',
    'Hotel Room 12', '2021-09-15', 7500, '2024-09-15', 'VisionTech Supply',
    'Guest suite wall-mounted display.', 'Inactive'
  ).lastInsertRowid;
  insertPassport.run(d6, 'PSP-006');

  // Extra devices for Osama to make Admin Users/Devices realistic
  const d7 = insertDevice.run(
    'ID 007', osamaId, 'Projector', 'Epson EB-L520U Laser Projector',
    'Office devices', 'Good', 'Epson', 'EB-L520U', 'EP-2024-77120',
    'Auditorium A', '2024-02-10', 11200, '2027-02-10', 'Metro Office Supply',
    'Main conference hall laser projector.', 'Working'
  ).lastInsertRowid;
  insertPassport.run(d7, 'PSP-007');

  // Documents (matching P6 & P7)
  const insertDoc = db.prepare(`
    INSERT INTO documents (device_id, user_id, file_name, doc_type, file_path, mime_type, file_size_bytes, file_size_label, invoice_number, supplier, invoice_date, total_amount, extracted_serial, uploaded_at)
    VALUES (?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertDoc.run(d1, mohamedId, 'User Manual — Printer.pdf', 'Manual', manualUrl, 4800000, '4.8 MB', '', 'HP Inc.', '', '', 'HP-2023-00184', 'Apr 08, 2025');
  insertDoc.run(d3, mohamedId, 'Warranty Certificate — Washing Machine.pdf', 'Warranty', warrantyUrl, 1200000, '1.2 MB', '', 'EuroAppliance Co.', '2024-01-20', '', 'BS-2024-88210', 'Apr 06, 2025');
  insertDoc.run(d2, mohamedId, 'Purchase Invoice — Refrigerator.pdf', 'Invoice', invoiceUrl, 720000, '720 KB', 'AS-99102', 'Arctic Systems Ltd', '2022-04-14', '$41,785.00', 'LG-2022-44019', 'Apr 03, 2025');
  insertDoc.run(d4, mohamedId, 'Safety Check Report.pdf', 'Check', safetyUrl, 2100000, '2.1 MB', '', 'Hospitality Gear', '2025-03-29', '', 'DL-2023-31002', 'Mar 29, 2025');
  insertDoc.run(d5, mohamedId, 'Air Conditioner Service List.pdf', 'Repair record', serviceListUrl, 940000, '940 KB', '', 'CoolAir Distributors', '2025-03-24', '', 'CR-2022-19404', 'Mar 24, 2025');
  insertDoc.run(d1, mohamedId, 'Warranty Certificate.pdf', 'Warranty', warrantyUrl, 1200000, '1.2 MB', '', 'Metro Office Supply', '2023-02-02', '', 'HP-2023-00184', 'Feb 12, 2023');
  insertDoc.run(d1, mohamedId, 'Purchase Invoice.pdf', 'Invoice', invoiceUrl, 720000, '720 KB', 'MO-230184', 'Metro Office Supply', '02 / 02 / 2023', '$20,940.50', 'HP-2023-00184', 'Feb 12, 2023');

  // Maintenance Requests (matching P9, P11, P15, P16, P17, P20)
  const insertReq = db.prepare(`
    INSERT INTO maintenance_requests (request_code, device_id, user_id, assigned_staff_id, admin_id, problem_title, problem_type, priority, problem_description, location, status, cause, work_done, notes, repair_cost, time_spent_hours, expected_date, submitted_at, submitted_time, assigned_at, started_at, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const r48 = insertReq.run(
    'ID 048', d6, mohamedId, omarId, ahmedId,
    'TV screen flickering', 'Display / Electrical', 'High',
    'The TV screen flickers and sometimes goes black, especially after it has been on for a few hours. The sound still works.',
    'Hotel Room 12', 'In progress',
    'The screen cable is loose.', '', '', 0, 0,
    'Expected Apr 12, 2025', 'Apr 10, 2025', '8:42 AM', 'Apr 10, 2025 · 10:15 AM', 'Apr 11, 2025 · 9:00 AM', ''
  ).lastInsertRowid;

  insertReq.run(
    'ID 047', d2, mohamedId, youssefId, ahmedId,
    'Loud noise from fan', 'Cooling / Mechanical', 'Medium',
    'Condenser fan emits a loud rattling vibration during cooling cycles.',
    'Hotel Kitchen', 'Assigned', '', '', '', 0, 0,
    'Expected Apr 13, 2025', 'Apr 09, 2025', '2:15 PM', 'Apr 09, 2025 · 4:00 PM', '', ''
  );

  insertReq.run(
    'ID 046', d4, mohamedId, null, null,
    'Not heating water', 'Heating Element', 'High',
    'Boiler temperature stays lukewarm; espresso extraction failing.',
    'Hotel Lobby', 'Waiting', '', '', '', 0, 0,
    '', 'Apr 09, 2025', '11:30 AM', '', '', ''
  );

  insertReq.run(
    'ID 045', d3, mohamedId, aliId, ahmedId,
    'Yearly safety check', 'Preventive Maintenance', 'Low',
    'Scheduled annual electrical and drum balance safety inspection.',
    'Laundry Room', 'Planned', '', '', '', 0, 0,
    '', 'Apr 08, 2025', '10:00 AM', 'Apr 08, 2025 · 11:00 AM', '', ''
  );

  insertReq.run(
    'ID 044', d5, mohamedId, youssefId, ahmedId,
    'Not cooling properly', 'HVAC', 'Medium',
    'Air conditioner blows room-temperature air even when set to 18°C.',
    'Meeting Room 2', 'Completed', 'Low refrigerant level & clogged filter',
    'Cleaned indoor evaporator coils and topped up R410A refrigerant.', 'Tested for 45 mins', 420, 2.0,
    '', 'Apr 06, 2025', '9:15 AM', 'Apr 06, 2025 · 9:30 AM', 'Apr 06, 2025 · 11:00 AM', 'Apr 06, 2025'
  );

  insertReq.run(
    'ID 043', d1, mohamedId, omarId, ahmedId,
    'Regular service', 'Preventive Maintenance', 'Low',
    'Scheduled quarterly cleaning, calibration, and drum inspection.',
    'Main Office', 'Completed', 'Normal wear',
    'Regular service and cleaning', 'Replaced pickup rollers', 690, 1.5,
    '', 'Mar 28, 2025', '9:00 AM', 'Mar 28, 2025 · 9:20 AM', 'Mar 28, 2025 · 10:00 AM', 'Mar 28, 2025'
  );

  // Additional requests shown in P15 & P20
  insertReq.run(
    'ID 053', d3, mohamedId, null, null,
    'Drum not spinning', 'Mechanical', 'Medium',
    'Washer fills with water but drum fails to spin during wash cycle.',
    'Laundry Room', 'Waiting', '', '', '', 0, 0, '', 'Apr 11, 2025', '8:10 AM', '', '', ''
  );

  insertReq.run(
    'ID 054', d5, mohamedId, null, null,
    'Remote control not working', 'Control / Sensor', 'Low',
    'IR receiver on indoor AC unit is unresponsive to remote.',
    'Meeting Room 2', 'Waiting', '', '', '', 0, 0, '', 'Apr 11, 2025', '9:05 AM', '', '', ''
  );

  insertReq.run(
    'ID 055', d1, mohamedId, null, null,
    'Paper jams frequently', 'Feed Assembly', 'High',
    'Tray 2 paper feed causes recurring jams on multi-page jobs.',
    'Main Office', 'Waiting', '', '', '', 0, 0, '', 'Apr 11, 2025', '10:20 AM', '', '', ''
  );

  insertReq.run(
    'ID 060', d2, osamaId, omarId, ahmedId,
    'Loud noise from fan', 'Cooling / Mechanical', 'Medium',
    'Secondary fan rattling noise near rear compressor housing.',
    'Hotel Kitchen', 'In progress', 'Loose mounting bracket', '', '', 0, 0,
    '', 'Apr 09, 2025', '1:10 PM', 'Apr 09, 2025 · 2:00 PM', 'Apr 10, 2025 · 10:00 AM', ''
  );

  insertReq.run(
    'ID 062', d1, osamaId, omarId, ahmedId,
    'Paper jams frequently', 'Feed Assembly', 'High',
    'Duplexer unit misfeeding sheets every 5-10 pages.',
    'Main Office', 'Assigned', '', '', '', 0, 0,
    '', 'Apr 11, 2025', '11:00 AM', 'Apr 11, 2025 · 11:30 AM', '', ''
  );

  // Attachments & Updates for ID 048 (matches P11 & P16)
  db.prepare('INSERT INTO request_attachments (request_id, file_name, file_path, file_size_label) VALUES (?, ?, ?, ?)')
    .run(r48, 'Attachment.pdf', safetyUrl, '320 KB');

  const insertUpdate = db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)');
  insertUpdate.run(r48, mohamedId, 'Mohamed Hassan', 'Request sent with 1 file.', 'Apr 10 · 8:42 AM');
  insertUpdate.run(r48, ahmedId, 'Ahmed Mansour', 'Request assigned to Omar Khalil.', 'Apr 10 · 10:15 AM');
  insertUpdate.run(r48, omarId, 'Omar Khalil', 'Work started. The device is switched off for checking.', 'Apr 11 · 9:00 AM');
  insertUpdate.run(r48, omarId, 'Omar Khalil', 'The door sensor is out of place and the belt is worn. A new belt arrives this afternoon.', 'Apr 11 · 11:20 AM');

  // Maintenance History (matches P6, P12, P13, P22)
  const insertHistory = db.prepare(`
    INSERT INTO maintenance_history (device_id, request_id, technician_id, technician_name, maintenance_date, problem, cause, repair_done, repair_cost, duration_hours, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Printer ID 001 -> 3 repairs totaling $1,380 (7% of $18,450) -> Repair
  insertHistory.run(d1, null, omarId, 'Omar Khalil', 'Mar 28, 2025', 'Yearly check', 'Normal wear', 'Regular service and cleaning', 690, 2.0, 'Completed');
  insertHistory.run(d1, null, youssefId, 'Youssef Nasser', 'Jan 12, 2025', 'Printing too light', 'Empty toner', 'Toner cartridge replaced', 690, 1.0, 'Completed');
  insertHistory.run(d1, null, youssefId, 'Youssef Nasser', 'Oct 08, 2023', 'Paper getting stuck', 'Worn paper roller', 'Roller replaced and printer calibrated', 0, 1.5, 'Fixed');

  // Refrigerator ID 002 -> 6 repairs totaling $23,400 (56% of $41,785) -> Replace
  insertHistory.run(d2, null, youssefId, 'Youssef Nasser', 'Feb 18, 2025', 'Compressor failure', 'Overheated motor', 'Compressor assembly replaced', 8200, 5.5, 'Completed');
  insertHistory.run(d2, null, omarId, 'Omar Khalil', 'Nov 04, 2024', 'Temperature fluctuation', 'Faulty thermostat board', 'Replaced main control PCB', 4100, 3.0, 'Completed');
  insertHistory.run(d2, null, youssefId, 'Youssef Nasser', 'Aug 12, 2024', 'Frost buildup', 'Defrost heater burnout', 'Defrost element & sensor replaced', 2900, 2.5, 'Completed');
  insertHistory.run(d2, null, aliId, 'Ali Farouk', 'May 09, 2024', 'Coolant leak', 'Cracked evaporator pipe', 'Brazed pipe and refilled coolant', 3400, 4.0, 'Fixed');
  insertHistory.run(d2, null, youssefId, 'Youssef Nasser', 'Jan 21, 2024', 'Door seal gap', 'Torn gasket', 'Replaced commercial door gaskets', 1900, 1.5, 'Completed');
  insertHistory.run(d2, null, omarId, 'Omar Khalil', 'Sep 14, 2023', 'Fan motor seized', 'Bearing failure', 'Replaced condenser fan motor', 2900, 2.5, 'Completed');

  // Washing Machine ID 003 -> 1 repair (Not enough data)
  insertHistory.run(d3, null, aliId, 'Ali Farouk', 'Dec 11, 2024', 'Drain pump noise', 'Debris in impeller', 'Cleaned drain trap and replaced seal', 320, 1.5, 'Completed');

  // Coffee Machine ID 004 -> 2 repairs totaling $520 -> Repair
  insertHistory.run(d4, null, amrId, 'Amr Ibrahim', 'Feb 03, 2025', 'Low steam pressure', 'Scale buildup', 'Descaled boiler and replaced O-rings', 280, 1.5, 'Completed');
  insertHistory.run(d4, null, amrId, 'Amr Ibrahim', 'Oct 19, 2024', 'Grinder jam', 'Foreign particle', 'Calibrated burr grinder', 240, 1.0, 'Fixed');

  // TV ID 006 -> 3 repairs totaling $610 -> Repair
  insertHistory.run(d6, null, omarId, 'Omar Khalil', 'Jan 25, 2025', 'HDMI port loose', 'Board solder fatigue', 'Re-soldered HDMI input port', 210, 1.5, 'Completed');
  insertHistory.run(d6, null, omarId, 'Omar Khalil', 'Sep 12, 2024', 'Backlight dim', 'LED strip wear', 'Replaced 2 LED backlight strips', 260, 2.5, 'Completed');
  insertHistory.run(d6, null, amrId, 'Amr Ibrahim', 'Apr 03, 2024', 'Firmware freeze', 'Corrupt flash', 'Flashed hospitality firmware', 140, 1.0, 'Fixed');

  // Notifications (matches P14_NOTIFICATIONS)
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, device_id, request_id, notification_type, title, message, ref_label, date_group, time_label, delivery_status, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Delivered', ?)
  `);

  insertNotif.run(mohamedId, d6, r48, 'Update', 'Repair in progress', 'Omar Khalil started work on your TV screen request.', 'ID 048 · TV', 'TODAY', '11:20 AM', 0);
  insertNotif.run(mohamedId, d6, r48, 'Assignment', 'Technician assigned', 'Your request was assigned to Omar Khalil.', 'ID 048 · TV', 'TODAY', '10:15 AM', 0);
  insertNotif.run(mohamedId, d1, null, 'Warranty', 'Warranty expires in 30 days', 'The warranty for Printer ends on May 10, 2025.', 'ID 001 · Printer', 'TODAY', '8:00 AM', 0);
  insertNotif.run(mohamedId, d6, r48, 'Confirmation', 'Request received', 'We got your request. We will assign a technician soon.', 'ID 048 · TV', 'YESTERDAY', '8:42 AM', 1);
  insertNotif.run(mohamedId, d4, null, 'Reminder', 'Service due this week', 'Regular check for Coffee Machine is on Apr 12.', 'ID 004 · Coffee Machine', 'YESTERDAY', '9:00 AM', 1);
  insertNotif.run(mohamedId, d1, null, 'Update', 'Request completed', 'Regular service is finished.', 'ID 043 · Printer', 'EARLIER', 'Apr 8', 1);
  insertNotif.run(mohamedId, d5, null, 'Warranty', 'Warranty expired', 'The warranty for Air Conditioner ended on Mar 31, 2025.', 'ID 005 · Air Conditioner', 'EARLIER', 'Apr 1', 1);

  // Staff notifications for Omar
  insertNotif.run(omarId, d6, r48, 'Assignment', 'New request assigned', 'You were assigned ID 048 · TV screen flickering in Hotel Room 12.', 'ID 048 · TV', 'TODAY', '10:15 AM', 0);
  insertNotif.run(omarId, d1, null, 'Assignment', 'New request assigned', 'You were assigned ID 062 · Paper jams frequently in Main Office.', 'ID 062 · Printer', 'TODAY', '11:30 AM', 0);

  // System Problems (matches P21_SHOW SYSTEM PROBLEMS)
  const insertProb = db.prepare(`
    INSERT INTO system_problems (problem_code, title, description, category, priority, status, source, reported_by_id, reported_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProb.run('ID 301', 'Login stops working on phones', 'Some users are logged out after 2 minutes on phones.', 'Login', 'High', 'Open', 'User report', mohamedId, 'Apr 11, 2025');
  insertProb.run('ID 300', 'Scanner reads serial numbers wrong', 'OCR misinterprets hyphenated characters on low-contrast receipts.', 'Scanner', 'Medium', 'Checking', 'System', ahmedId, 'Apr 10, 2025');
  insertProb.run('ID 299', 'Emails arrive late', 'Scheduled warranty reminder emails experienced a 4-minute delay.', 'Notifications', 'Medium', 'Working on it', 'System', ahmedId, 'Apr 09, 2025');
  insertProb.run('ID 298', 'Big files do not upload', 'Large PDF manuals near 10 MB timed out over slow mobile connections.', 'Documents', 'High', 'Open', 'Technician report', omarId, 'Apr 08, 2025');
  insertProb.run('ID 297', 'Report is missing totals', 'Monthly summary PDF omitted subtotal row on filtered date range.', 'Reports', 'Low', 'Fixed', 'User report', mohamedId, 'Apr 05, 2025');
  insertProb.run('ID 296', 'Same ID used twice', 'Concurrent device creation briefly collided before unique constraint patch.', 'Device', 'Medium', 'Closed', 'Admin check', ahmedId, 'Apr 02, 2025');
}

// Run standalone if invoked via `npm run seed`
const isDirect = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirect) {
  await seedDatabase(process.argv.includes('--force'));
  console.log('EquipCare database seeded successfully.');
}
