import { ClinicVisitInsightReport, PatientRecord } from '../types';

/**
 * Pure TypeScript PDF 1.4 generator (zero external dependencies).
 * Produces a real downloadable .pdf file using standard Type1 Helvetica fonts,
 * multi-page pagination, wrapped sections, and TraceCare branded header/footer.
 */

function toPdfAscii(input: string): string {
  const normalized = (input ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u2026/g, '...')
    .replace(/\r?\n/g, ' ');

  let out = '';
  let nonAsciiCount = 0;
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      out += normalized[i];
    } else {
      nonAsciiCount++;
      out += ' ';
    }
  }
  const collapsed = out.replace(/\s+/g, ' ').trim();
  if (!collapsed && nonAsciiCount > 0) {
    return '[Non-Latin script note: view full text in TraceCare Print / Save as PDF preview]';
  }
  return collapsed;
}

function escapePdfText(text: string): string {
  return toPdfAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const safe = toPdfAscii(text);
  if (!safe) return [];
  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      if (word.length > maxChars) {
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildClinicVisitPdfBytes(
  report: ClinicVisitInsightReport,
  patient: PatientRecord | undefined,
  doctorName: string
): Uint8Array {
  const PAGE_W = 595.28; // A4 width in pt
  const PAGE_H = 841.89; // A4 height in pt
  const MARGIN_X = 44;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const BOTTOM_Y = 60;

  const pages: string[][] = [];
  let cmds: string[] = [];
  let y = PAGE_H - 48;

  const startNewPage = (isFirst: boolean) => {
    if (cmds.length > 0) pages.push(cmds);
    cmds = [];

    if (isFirst) {
      // Branded top banner rectangle (Twilight Indigo #1A2145)
      cmds.push('0.102 0.129 0.271 rg');
      cmds.push(`0 ${PAGE_H - 96} ${PAGE_W} 96 re f`);
      // Accent bar (#4457D4)
      cmds.push('0.267 0.341 0.831 rg');
      cmds.push(`0 ${PAGE_H - 101} ${PAGE_W} 5 re f`);

      // Header text
      cmds.push('1 1 1 rg');
      cmds.push(`BT /F2 20 Tf ${MARGIN_X} ${PAGE_H - 44} Td (TraceCare Multispecialty Clinic) Tj ET`);
      cmds.push('0.76 0.82 0.99 rg');
      cmds.push(
        `BT /F1 10 Tf ${MARGIN_X} ${PAGE_H - 62} Td (Doctor-Reviewed Clinic Visit Insights Summary  |  Patient Copy) Tj ET`
      );
      cmds.push('0.90 0.93 1 rg');
      cmds.push(
        `BT /F1 8.5 Tf ${MARGIN_X} ${PAGE_H - 79} Td (Status: ${escapePdfText(report.status)}  |  Ref: ${escapePdfText(report.verificationHash ?? 'DRAFT-PREVIEW')}) Tj ET`
      );
      y = PAGE_H - 122;
    } else {
      cmds.push('0.267 0.341 0.831 rg');
      cmds.push(`${MARGIN_X} ${PAGE_H - 42} ${CONTENT_W} 1.5 re f`);
      cmds.push('0.38 0.42 0.56 rg');
      cmds.push(
        `BT /F2 8.5 Tf ${MARGIN_X} ${PAGE_H - 35} Td (TraceCare Clinic Visit Insights - ${escapePdfText(report.patientName)} (${escapePdfText(report.patientMrn)})) Tj ET`
      );
      y = PAGE_H - 66;
    }
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < BOTTOM_Y) {
      startNewPage(false);
    }
  };

  const drawText = (
    text: string,
    x: number,
    currY: number,
    size: number,
    font: '/F1' | '/F2' = '/F1',
    rgb: [number, number, number] = [0.1, 0.13, 0.27]
  ) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
    cmds.push(`BT ${font} ${size} Tf ${x.toFixed(1)} ${currY.toFixed(1)} Td (${escapePdfText(text)}) Tj ET`);
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    y -= 6;
    cmds.push('0.94 0.95 0.99 rg');
    cmds.push(`${MARGIN_X} ${y - 6} ${CONTENT_W} 20 re f`);
    cmds.push('0.267 0.341 0.831 rg');
    cmds.push(`${MARGIN_X} ${y - 6} 3 20 re f`);
    drawText(title.toUpperCase(), MARGIN_X + 10, y + 0.5, 9.5, '/F2', [0.1, 0.13, 0.27]);
    y -= 20;
  };

  const drawParagraph = (text: string, size = 9.5, color: [number, number, number] = [0.22, 0.25, 0.37]) => {
    const lines = wrapText(text, Math.floor((CONTENT_W - 8) / (size * 0.52)));
    for (const line of lines) {
      ensureSpace(14);
      drawText(line, MARGIN_X + 4, y, size, '/F1', color);
      y -= size + 4.2;
    }
    y -= 4;
  };

  const drawBullets = (items: string[], size = 9.2, color: [number, number, number] = [0.22, 0.25, 0.37]) => {
    const clean = items.filter((it) => it && it.trim().length > 0);
    if (clean.length === 0) {
      drawParagraph('None noted in this recording.', size, [0.45, 0.49, 0.6]);
      return;
    }
    const maxChars = Math.floor((CONTENT_W - 20) / (size * 0.52));
    for (const item of clean) {
      const wrapped = wrapText(item, maxChars);
      for (let i = 0; i < wrapped.length; i++) {
        ensureSpace(13);
        if (i === 0) {
          drawText('-', MARGIN_X + 6, y, size, '/F2', [0.267, 0.341, 0.831]);
        }
        drawText(wrapped[i], MARGIN_X + 16, y, size, '/F1', color);
        y -= size + 3.8;
      }
      y -= 2;
    }
    y -= 4;
  };

  // Start page 1
  startNewPage(true);

  // Patient metadata box (strictly recording identity & metadata — no unrecorded chart allergies)
  cmds.push('0.965 0.972 0.992 rg');
  cmds.push(`${MARGIN_X} ${y - 54} ${CONTENT_W} 58 re f`);
  cmds.push('0.84 0.86 0.93 RG 0.7 w');
  cmds.push(`${MARGIN_X} ${y - 54} ${CONTENT_W} 58 re S`);

  drawText('PATIENT', MARGIN_X + 12, y - 14, 7.5, '/F2', [0.45, 0.49, 0.62]);
  drawText(`${report.patientName} (${report.patientMrn})`, MARGIN_X + 12, y - 28, 10, '/F2');
  drawText(
    patient ? `${patient.age}y | ${patient.sex}` : 'Clinic Visit Copy',
    MARGIN_X + 12,
    y - 42,
    8.5,
    '/F1',
    [0.35, 0.39, 0.52]
  );

  drawText('VISIT & RECORDING', MARGIN_X + 265, y - 14, 7.5, '/F2', [0.45, 0.49, 0.62]);
  drawText(`Date: ${report.visitDate}  |  Duration: ${report.durationLabel}`, MARGIN_X + 265, y - 28, 9, '/F2');
  drawText(
    `Source: ${report.recordingSource}  |  Audio Purged: ${report.audioPurged ? 'Yes (DPDP)' : 'No'}`,
    MARGIN_X + 265,
    y - 42,
    8.5,
    '/F1',
    [0.35, 0.39, 0.52]
  );
  y -= 72;

  // Report title
  drawText(report.title, MARGIN_X, y, 13, '/F2', [0.1, 0.13, 0.27]);
  y -= 18;

  // Sections (strictly include only content present in the recorded report)
  drawSectionHeading('Visit Summary');
  drawParagraph(report.executiveSummary);

  if (report.patientFriendlySummary.trim()) {
    drawSectionHeading('In Simple Words');
    drawParagraph(report.patientFriendlySummary);
  }

  if (report.symptomsAndConcerns.length > 0) {
    drawSectionHeading('Symptoms & Concerns Discussed');
    drawBullets(report.symptomsAndConcerns);
  }

  if (report.medicationsDiscussed.length > 0) {
    drawSectionHeading('Medications & Dosages Mentioned');
    drawBullets(report.medicationsDiscussed);
  }

  if (report.safetyAndAllergyAlerts.length > 0) {
    drawSectionHeading('Allergy & Safety Alerts Mentioned');
    drawBullets(report.safetyAndAllergyAlerts, 9.2, [0.58, 0.15, 0.2]);
  }

  if (report.actionPlan.length > 0) {
    drawSectionHeading("Doctor's Action Plan & Next Steps");
    drawBullets(report.actionPlan);
  }

  if (report.followUpTests.length > 0) {
    drawSectionHeading('Follow-Up Tests Mentioned');
    drawBullets(report.followUpTests);
  }

  if (report.lifestyleGuidance.length > 0) {
    drawSectionHeading('Home Care & Lifestyle Discussed');
    drawBullets(report.lifestyleGuidance);
  }

  if (report.doctorNotes.trim()) {
    drawSectionHeading('Attending Doctor Notes');
    drawParagraph(report.doctorNotes);
  }

  // Signature block
  ensureSpace(90);
  y -= 10;
  cmds.push('0.84 0.86 0.93 RG 0.75 w');
  cmds.push(`${MARGIN_X} ${y} m ${MARGIN_X + CONTENT_W} ${y} l S`);
  y -= 18;
  drawText(
    'Medical Disclaimer: Generated from clinic visit recording and verified by the attending doctor.',
    MARGIN_X,
    y,
    8,
    '/F1',
    [0.42, 0.46, 0.58]
  );
  drawText(
    'Seek urgent medical care if symptoms worsen unexpectedly. Always follow verified prescription doses.',
    MARGIN_X,
    y - 12,
    8,
    '/F1',
    [0.42, 0.46, 0.58]
  );

  const signer = report.reviewedBy ?? doctorName;
  drawText(`Reviewed & Signed: ${signer}`, MARGIN_X + 290, y, 9.2, '/F2');
  drawText(
    report.reviewedAt ? `Approved: ${report.reviewedAt}` : 'Status: Draft Preview (Not yet signed)',
    MARGIN_X + 290,
    y - 13,
    8.2,
    '/F1',
    [0.35, 0.39, 0.52]
  );
  drawText(
    `Verification Hash: ${report.verificationHash ?? 'Pending Approval'}`,
    MARGIN_X + 290,
    y - 25,
    7.8,
    '/F1',
    [0.267, 0.341, 0.831]
  );

  pages.push(cmds);

  // Add page numbers to every page
  const totalPages = pages.length;
  for (let i = 0; i < totalPages; i++) {
    pages[i].push('0.48 0.52 0.64 rg');
    pages[i].push(
      `BT /F1 8 Tf ${MARGIN_X} 28 Td (TraceCare Clinical AI Workspace  |  DPDP Consent Verified) Tj ET`
    );
    pages[i].push(
      `BT /F1 8 Tf ${PAGE_W - MARGIN_X - 54} 28 Td (Page ${i + 1} of ${totalPages}) Tj ET`
    );
  }

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length; // 1-indexed object number
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageObjIds: number[] = [];
  for (const pageCmds of pages) {
    const stream = pageCmds.join('\n');
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>`
    );
    pageObjIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdf);
}

export function downloadClinicVisitPdf(
  report: ClinicVisitInsightReport,
  patient: PatientRecord | undefined,
  doctorName: string
): string {
  const bytes = buildClinicVisitPdfBytes(report, patient, doctorName);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const safeName = report.patientName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `TraceCare_Visit_Insights_${safeName}_${report.visitDate}.pdf`;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}
