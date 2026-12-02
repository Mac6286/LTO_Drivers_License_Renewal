const renewalPdfTitle = "LTO Driver's License Renewal";
const renewalPdfWidth = 595;
const renewalPdfHeight = 842;

async function downloadRenewalPdf(button) {
  const paymentRecord = paymentDocument();
  if (!paymentRecord || button.disabled) return;
  const office = paymentRecord.method === 'office';
  const error = $('payment-pdf-error');
  const fileName = `LTO-Drivers-License-Renewal-${ref()}.pdf`;
  const sections = [
    {
      title: 'Application confirmation',
      rows: [...applicationSummaryRows(), ...confirmationRows()],
    },
    {
      title: paymentDocumentTitle(paymentRecord),
      rows: [
        ...paymentDocumentRows(paymentRecord),
        ...paymentRecord.rows.map(([label, amount]) => [label, pesoFormatter.format(amount)]),
        [office ? 'Amount due' : 'Amount due (payment not processed)', pesoFormatter.format(feeTotal(paymentRecord.rows))],
      ],
    },
  ];
  button.disabled = true;
  button.textContent = 'Preparing PDF…';
  error.textContent = '';
  try {
    const logo = document.querySelector('.brand img');
    await logo.decode();
    const pages = await Promise.all(sections.map((section, index) =>
      renderRenewalPdfPage(section, logo, index + 1, sections.length)));
    if (!button.isConnected) return;
    const url = URL.createObjectURL(createRenewalPdf(pages));
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Application and payment details saved as PDF.');
    go('thank-you');
  } catch {
    if (error.isConnected) error.textContent = 'The PDF could not be created. Please try again.';
  } finally {
    button.disabled = false;
    button.textContent = paymentPdfLabel(paymentRecord);
  }
}

function pdfTextLines(context, text, width) {
  const lines = [];
  let line = '';
  for (const word of String(text ?? '—').split(/\s+/)) {
    const candidate = line ? line + ' ' + word : word;
    if (context.measureText(candidate).width <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (context.measureText(line + character).width > width && line) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  return [...lines, line];
}

function renderRenewalPdfPage({ title, rows }, logo, number, count) {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = renewalPdfWidth * scale;
  canvas.height = renewalPdfHeight * scale;
  const context = canvas.getContext('2d');
  context.scale(scale, scale);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, renewalPdfWidth, renewalPdfHeight);
  context.fillStyle = '#17365d';
  context.fillRect(0, 0, renewalPdfWidth, 8);
  context.drawImage(logo, 40, 37, 44, 44);
  context.font = 'bold 22px system-ui';
  context.fillText(renewalPdfTitle, 98, 59);
  context.fillStyle = '#4a607d';
  context.font = '12px system-ui';
  context.fillText('Renewal Desk · Local copy · Not an LTO document', 99, 80);

  context.fillStyle = '#17365d';
  context.font = 'bold 18px system-ui';
  context.fillText(title, 40, 125);
  let y = 154;
  for (const [label, value] of rows) {
    context.fillStyle = '#17365d';
    context.font = 'bold 11px system-ui';
    const labelLines = pdfTextLines(context, label, 165);
    labelLines.forEach((line, index) => context.fillText(line, 40, y + index * 16));
    context.fillStyle = '#263b55';
    context.font = '12px system-ui';
    const lines = pdfTextLines(context, value, 336);
    lines.forEach((line, index) => context.fillText(line, 219, y + index * 16));
    y += (Math.max(labelLines.length, lines.length) - 1) * 16 + 13;
    context.fillStyle = '#dce5f0';
    context.fillRect(40, y, renewalPdfWidth - 80, 1);
    y += 16;
  }
  context.fillStyle = '#4a607d';
  context.font = '11px system-ui';
  context.fillText(`Page ${number} of ${count}`, 40, renewalPdfHeight - 35);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve({ blob, width: canvas.width, height: canvas.height });
      else reject(new Error('Could not render PDF page'));
    }, 'image/jpeg', .94);
  });
}

function createRenewalPdf(pages) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [0];
  let length = 0;
  function append(value) {
    const part = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(part);
    length += part.size ?? part.byteLength;
  }
  function object(id, ...contents) {
    offsets[id] = length;
    append(`${id} 0 obj\n`);
    contents.forEach(append);
    append('\nendobj\n');
  }

  append('%PDF-1.4\n%âãÏÓ\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds = pages.map((_, index) => 3 + index * 3);
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] >>`);
  pages.forEach(({ blob, width, height }, index) => {
    const id = pageIds[index];
    const content = `q ${renewalPdfWidth} 0 0 ${renewalPdfHeight} 0 0 cm /PageImage Do Q`;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${renewalPdfWidth} ${renewalPdfHeight}] /Resources << /XObject << /PageImage ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${content.length} >>\nstream\n`, content, '\nendstream');
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${blob.size} >>\nstream\n`, blob, '\nendstream');
  });
  const infoId = 3 + pages.length * 3;
  object(infoId, `<< /Title (${renewalPdfTitle}) /Author (Renewal Desk) >>`);
  const crossReference = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach(offset => append(`${String(offset).padStart(10, '0')} 00000 n \n`));
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
