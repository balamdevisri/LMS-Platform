const assert = require('assert');
const fs = require('fs');
const { formatCertificateId, verifyUrl, generateCertificatePdf, sanitizePdfText } = require('../api/_lib/certificate');
(async () => {
  assert.strictEqual(formatCertificateId(2026, 1), 'KQ-2026-0001');
  assert.strictEqual(formatCertificateId(2026, 12345), 'KQ-2026-12345');
  assert.strictEqual(verifyUrl('KQ-2026-0001'), 'https://kaizenq.in/verify-certificate/KQ-2026-0001');
  const pdf = await generateCertificatePdf({ studentName: 'Sample Student', courseTitle: 'Generative AI Course', date: '24-12-2026', certificateId: 'KQ-2026-0001' });
  assert.ok(pdf.length > 20000, 'pdf size ' + pdf.length);
  assert.strictEqual(Buffer.from(pdf.slice(0, 5)).toString(), '%PDF-');
  fs.writeFileSync(__dirname + '/sample-certificate.pdf', pdf);
  // long names shrink, still valid
  const pdf2 = await generateCertificatePdf({ studentName: 'A Very Long Student Name For Testing Purpose', courseTitle: 'Advanced Generative AI And Agentic Systems Course', date: '24-12-2026', certificateId: 'KQ-2026-0002' });
  assert.ok(pdf2.length > 20000);
  assert.strictEqual(sanitizePdfText('Manoj \u0C2E\u0C28\u0C4B\u0C1C\u0C4D \u{1F393}'), 'Manoj');
  const pdf3 = await generateCertificatePdf({ studentName: 'Student \u0C35\u0C3F\u0C26\u0C4D\u0C2F\u0C3E\u0C30\u0C4D\u0C25\u0C3F \u{1F393}', courseTitle: 'Course \u2013 Advanced', date: '24-12-2026', certificateId: 'KQ-2026-0003' });
  assert.ok(pdf3.length > 20000);
  console.log('ALL TESTS PASS, sample pdf bytes', pdf.length);
})().catch((e) => { console.error(e); process.exit(1); });
