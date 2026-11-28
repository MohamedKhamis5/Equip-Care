import PDFDocument from 'pdfkit';

/**
 * Generates a styled Device Passport PDF stream (REQ-9, REQ-10).
 */
export function buildDevicePassportPDF(res, { device, passport, documents = [], history = [], recommendation }) {
  const doc = new PDFDocument({ margin: 46, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Device-Passport-${device.device_code.replace(/\s+/g, '-')}.pdf"`);
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 92).fill('#0F766E');
  doc.fillColor('#FFFFFF').fontSize(22).font('Helvetica-Bold').text('EquipCare — Device Passport', 46, 26);
  doc.fontSize(10).font('Helvetica').fillColor('#CCFBF1')
    .text(`Passport ID: ${passport?.passport_code || `PSP-${device.device_code}`}   |   Generated: ${new Date().toISOString().slice(0, 10)}`, 46, 56);

  let y = 114;

  // Device Overview Box
  doc.fillColor('#172524').fontSize(16).font('Helvetica-Bold').text(`${device.name} (${device.device_code})`, 46, y);
  y += 22;
  doc.fillColor('#52605E').fontSize(10).font('Helvetica').text(device.subtitle || `${device.brand} ${device.model}`, 46, y);
  y += 24;

  // Key-Value Metadata Grid
  const pairs = [
    ['Category', device.category],
    ['Location', device.location],
    ['Status', device.status],
    ['Condition', device.condition],
    ['Manufacturer / Brand', device.brand || '—'],
    ['Model', device.model || '—'],
    ['Serial Number', device.serial_number || '—'],
    ['Supplier', device.supplier || '—'],
    ['Purchase Date', device.purchase_date || '—'],
    ['Purchase Price', device.purchase_price ? `$${Number(device.purchase_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '—'],
    ['Warranty Ends', device.warranty_ends || '—'],
    ['Recommendation', recommendation?.decision || 'N/A'],
  ];

  doc.roundedRect(46, y, doc.page.width - 92, 168, 8).strokeColor('#DCE3E1').lineWidth(1).stroke();
  let rowY = y + 14;
  for (let i = 0; i < pairs.length; i += 2) {
    const [k1, v1] = pairs[i];
    const [k2, v2] = pairs[i + 1] || ['', ''];
    doc.fillColor('#71807D').fontSize(8.5).font('Helvetica').text(k1, 60, rowY);
    doc.fillColor('#172524').fontSize(10).font('Helvetica-Bold').text(String(v1), 60, rowY + 11);
    if (k2) {
      doc.fillColor('#71807D').fontSize(8.5).font('Helvetica').text(k2, 310, rowY);
      doc.fillColor('#172524').fontSize(10).font('Helvetica-Bold').text(String(v2), 310, rowY + 11);
    }
    rowY += 26;
  }
  y += 190;

  // Warranty & Recommendation Summary
  doc.fillColor('#087E78').fontSize(12).font('Helvetica-Bold').text('Warranty & Lifecycle Recommendation', 46, y);
  y += 18;
  doc.fillColor('#172524').fontSize(10).font('Helvetica')
    .text(`Warranty Status: ${recommendation?.warrantyActive ? `Active (${recommendation.warrantyDaysRemaining} days remaining)` : 'Expired / Not recorded'}`, 46, y);
  y += 15;
  doc.text(`Lifecycle Advice: ${recommendation?.decision || 'N/A'} — ${recommendation?.summary || ''}`, 46, y);
  y += 15;
  doc.text(`Total Repair Cost: $${Number(recommendation?.totalRepairCost || 0).toLocaleString()} (${recommendation?.costRatioPct || 0}% of purchase price) across ${history.length} repair(s).`, 46, y);
  y += 28;

  // Documents
  doc.fillColor('#087E78').fontSize(12).font('Helvetica-Bold').text(`Attached Documents (${documents.length})`, 46, y);
  y += 18;
  if (documents.length === 0) {
    doc.fillColor('#71807D').fontSize(9.5).font('Helvetica').text('No documents uploaded for this device.', 46, y);
    y += 18;
  } else {
    for (const d of documents.slice(0, 8)) {
      doc.fillColor('#172524').fontSize(9.5).font('Helvetica-Bold').text(`• ${d.file_name}`, 52, y, { continued: true });
      doc.fillColor('#71807D').font('Helvetica').text(`  [${d.doc_type} · ${d.file_size_label} · Uploaded ${d.uploaded_at}]`);
      y += 16;
    }
    y += 10;
  }

  // Maintenance History
  if (y > 680) { doc.addPage(); y = 50; }
  doc.fillColor('#087E78').fontSize(12).font('Helvetica-Bold').text(`Maintenance & Repair History (${history.length})`, 46, y);
  y += 18;
  if (history.length === 0) {
    doc.fillColor('#71807D').fontSize(9.5).font('Helvetica').text('No maintenance records logged yet.', 46, y);
  } else {
    for (const h of history) {
      if (y > 740) { doc.addPage(); y = 50; }
      doc.fillColor('#172524').fontSize(9.5).font('Helvetica-Bold')
        .text(`${h.maintenance_date} — ${h.problem} ($${Number(h.repair_cost).toLocaleString()}) [${h.status}]`, 52, y);
      y += 13;
      doc.fillColor('#52605E').fontSize(9).font('Helvetica')
        .text(`Repair done: ${h.repair_done}  |  Technician: ${h.technician_name} (${h.duration_hours} hrs)`, 62, y);
      y += 18;
    }
  }

  doc.end();
}

/**
 * Generates an Admin Maintenance Summary Report PDF (REQ-22, P22).
 */
export function buildAdminReportPDF(res, reportData) {
  const doc = new PDFDocument({ margin: 46, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="EquipCare-Maintenance-Report-${reportData.range || '6m'}.pdf"`);
  doc.pipe(res);

  doc.rect(0, 0, doc.page.width, 86).fill('#11958F');
  doc.fillColor('#FFFFFF').fontSize(20).font('Helvetica-Bold').text('EquipCare — Maintenance Analytics Report', 46, 24);
  doc.fontSize(10).font('Helvetica').fillColor('#E6FFFA')
    .text(`Period: ${reportData.rangeLabel}   |   Generated: ${new Date().toISOString().slice(0, 10)}`, 46, 52);

  let y = 110;
  doc.fillColor('#172524').fontSize(13).font('Helvetica-Bold').text('Key Performance Summary', 46, y);
  y += 22;

  const kpis = [
    `Total Devices: ${reportData.kpis.totalDevices} (${reportData.kpis.workingDevices} operational)`,
    `Total Requests (${reportData.rangeLabel}): ${reportData.kpis.totalRequests}`,
    `Average Fix Time: ${reportData.kpis.avgFixDays} days`,
    `Total Repair Costs: $${Number(reportData.kpis.totalRepairCost).toLocaleString()}`,
  ];
  for (const line of kpis) {
    doc.fillColor('#172524').fontSize(10.5).font('Helvetica').text(`• ${line}`, 54, y);
    y += 18;
  }

  y += 14;
  doc.fillColor('#087E78').fontSize(13).font('Helvetica-Bold').text('Most Repaired Devices', 46, y);
  y += 20;
  for (const dev of reportData.mostRepaired || []) {
    doc.fillColor('#172524').fontSize(10).font('Helvetica')
      .text(`• ${dev.name}: ${dev.repairs} repairs — $${Number(dev.totalCost).toLocaleString()}`, 54, y);
    y += 17;
  }

  y += 14;
  doc.fillColor('#087E78').fontSize(13).font('Helvetica-Bold').text('Repair vs Replace Recommendations', 46, y);
  y += 20;
  for (const rec of reportData.recommendations || []) {
    doc.fillColor('#172524').fontSize(10).font('Helvetica-Bold').text(`• ${rec.name} — [${rec.decision}]`, 54, y, { continued: true });
    doc.font('Helvetica').fillColor('#52605E').text(`  ${rec.note}`);
    y += 17;
  }

  doc.end();
}
