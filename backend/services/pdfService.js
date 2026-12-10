const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { uploadBuffer } = require('./storageService');

const FONT_REGULAR_PATH = path.join(__dirname, '..', 'assets', 'fonts', 'DejaVuSans.ttf');
const FONT_BOLD_PATH = path.join(__dirname, '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');

function formatPaiseINR(paise) {
  const num = Number(paise || 0) / 100;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateIndia(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

async function generateQuotePdfBuffer(quote, settings) {
  const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  const impactUrl = `${frontendBase}/impact/${quote._id}`;
  const qrBuffer = await QRCode.toBuffer(impactUrl, {
    width: 140,
    margin: 1,
    color: {
      dark: '#1E4D3B',
      light: '#FAF5EC',
    },
  });

  const hasCustomFonts = fs.existsSync(FONT_REGULAR_PATH) && fs.existsSync(FONT_BOLD_PATH);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (hasCustomFonts) {
      doc.registerFont('Body', FONT_REGULAR_PATH);
      doc.registerFont('Bold', FONT_BOLD_PATH);
    } else {
      doc.registerFont('Body', 'Helvetica');
      doc.registerFont('Bold', 'Helvetica-Bold');
    }

    const pageW = doc.page.width - 80; // 515.28
    const pricing = quote.pricing_breakdown || {};
    const delivery = quote.delivery_estimate || {};
    const impact = quote.impact_summary || {};
    const validityDays = settings?.quote_validity_days || 15;
    const issueDate = quote.releasedAt || quote.createdAt || new Date();

    // Header Banner
    doc.rect(40, 36, pageW, 68).fill('#1E4D3B');
    doc.fillColor('#FAF5EC').font('Bold').fontSize(17).text('KOTTRAVAI', 54, 48);
    doc
      .font('Body')
      .fontSize(9.5)
      .text('Women-Led Handcrafted Sustainable Corporate Gifting · Coimbatore, Tamil Nadu', 54, 70);
    doc
      .font('Bold')
      .fontSize(11)
      .fillColor('#F9E1D8')
      .text('PROFORMA QUOTATION', 40, 48, { width: pageW - 14, align: 'right' });
    doc
      .font('Body')
      .fontSize(9)
      .fillColor('#FAF5EC')
      .text(`Status: ${String(quote.status || 'RELEASED').toUpperCase()}`, 40, 68, {
        width: pageW - 14,
        align: 'right',
      });

    // Metadata Box
    const metaY = 114;
    doc.roundedRect(40, metaY, pageW, 66, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.fillColor('#231A15').font('Bold').fontSize(9);
    doc.text(`Quote #: ${quote.quote_number} (v${quote.version || 1})`, 52, metaY + 10);
    doc.text(`Client: ${quote.client_name || 'Corporate Client'}`, 52, metaY + 26);
    doc.text(
      `Recipient Type: ${quote.recipient_type === 'client' ? 'Business Client' : 'Employee'}`,
      52,
      metaY + 42
    );

    doc.font('Body').fontSize(9);
    doc.text(`Issue Date: ${formatDateIndia(issueDate)}`, 315, metaY + 10);
    doc.text(`Valid For: ${validityDays} days from issue`, 315, metaY + 26);
    doc.text(
      `Destination: ${pricing.destination_state || 'Tamil Nadu'} (${quote.quantity} hampers)`,
      315,
      metaY + 42
    );

    // Itemized Table Header
    let y = metaY + 82;
    doc.rect(40, y, pageW, 22).fill('#C45C3E');
    doc.fillColor('#FFFFFF').font('Bold').fontSize(8.2);
    doc.text('Product & Artisan Group', 48, y + 6, { width: 200 });
    doc.text('HSN', 252, y + 6, { width: 42 });
    doc.text('Qty/Box', 296, y + 6, { width: 44, align: 'right' });
    doc.text('Unit Price', 344, y + 6, { width: 62, align: 'right' });
    doc.text('Total Qty', 410, y + 6, { width: 48, align: 'right' });
    doc.text('Line Total', 462, y + 6, { width: 85, align: 'right' });
    y += 24;

    const items = Array.isArray(quote.items) ? quote.items : [];
    items.forEach((item, idx) => {
      const rowH = 30;
      if (idx % 2 === 1) {
        doc.rect(40, y, pageW, rowH).fill('#FBF7F0');
      }
      const lineTotalPaise =
        (item.unit_price_paise || 0) * (item.qty_per_hamper || 1) * (quote.quantity || 1);

      doc.fillColor('#231A15').font('Bold').fontSize(8.3).text(item.name, 48, y + 4, {
        width: 200,
        ellipsis: true,
      });
      doc
        .fillColor('#4A3B32')
        .font('Body')
        .fontSize(7.5)
        .text(`${item.artisan_group} · GST ${item.gst_rate}%`, 48, y + 16, { width: 200 });

      doc.fillColor('#231A15').font('Body').fontSize(8.3);
      doc.text(String(item.hsn || '-'), 252, y + 9, { width: 42 });
      doc.text(String(item.qty_per_hamper || 1), 296, y + 9, { width: 44, align: 'right' });
      doc.text(formatPaiseINR(item.unit_price_paise), 344, y + 9, { width: 62, align: 'right' });
      doc.text(String((item.qty_per_hamper || 1) * (quote.quantity || 1)), 410, y + 9, {
        width: 48,
        align: 'right',
      });
      doc.font('Bold').text(formatPaiseINR(lineTotalPaise), 462, y + 9, {
        width: 85,
        align: 'right',
      });

      y += rowH;
    });

    doc.moveTo(40, y + 2).lineTo(40 + pageW, y + 2).stroke('#D8C8B4');
    y += 12;

    // Cost & Tax Summary Box (Left) + Delivery & ESG Box (Right)
    const boxTop = y;
    const leftW = 278;
    const rightX = 40 + leftW + 14;
    const rightW = pageW - leftW - 14;

    // Left: Cost & Tax Breakdown
    doc.roundedRect(40, boxTop, leftW, 186, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.fillColor('#1E4D3B').font('Bold').fontSize(9.5).text('Cost & GST Summary', 52, boxTop + 10);

    const rows = [
      ['Items Subtotal (per hamper)', formatPaiseINR(pricing.items_subtotal_paise)],
      ['Eco Packaging (per hamper)', formatPaiseINR(pricing.packaging_paise)],
      [
        `Branding (${pricing.branding_method || 'none'})`,
        `${formatPaiseINR(pricing.branding_per_unit_paise)}/unit`,
      ],
      [
        'Setup + Freight (allocated/unit)',
        `${formatPaiseINR(pricing.allocated_one_time_paise)} (${formatPaiseINR(
          (pricing.setup_fee_paise || 0) + (pricing.freight_paise || 0)
        )} total)`,
      ],
      ['Pre-Tax Unit Price', formatPaiseINR(pricing.pre_tax_unit_paise)],
    ];

    const taxSplit = pricing.tax_split || {};
    if (taxSplit.type === 'CGST + SGST') {
      rows.push([
        `CGST + SGST (${pricing.max_gst_rate}% total)`,
        `${formatPaiseINR(taxSplit.cgst_paise)} + ${formatPaiseINR(taxSplit.sgst_paise)}`,
      ]);
    } else {
      rows.push([
        `IGST (${pricing.max_gst_rate || 5}% inter-state)`,
        formatPaiseINR(taxSplit.igst_paise ?? pricing.active_gst_paise),
      ]);
    }
    rows.push(['Final Unit Price (incl. GST)', formatPaiseINR(pricing.final_unit_paise)]);

    let ry = boxTop + 28;
    rows.forEach(([label, val], idx) => {
      const isStrong = idx === 4 || idx === 6;
      doc
        .fillColor('#352922')
        .font(isStrong ? 'Bold' : 'Body')
        .fontSize(8)
        .text(label, 52, ry, { width: 155 });
      doc
        .fillColor('#231A15')
        .font('Bold')
        .fontSize(8)
        .text(val, 206, ry, { width: 100, align: 'right' });
      ry += 16;
    });

    // Grand Total highlight strip
    doc.rect(48, boxTop + 142, leftW - 16, 22).fill('#1E4D3B');
    doc.fillColor('#FAF5EC').font('Bold').fontSize(9.5).text(
      `GRAND TOTAL (${quote.quantity} hampers)`,
      56,
      boxTop + 148
    );
    doc.text(formatPaiseINR(pricing.grand_total_paise), 48, boxTop + 148, {
      width: leftW - 24,
      align: 'right',
    });

    doc
      .fillColor('#4A3B32')
      .font('Body')
      .fontSize(6.8)
      .text(
        `GST Mode: ${String(pricing.gst_mode || 'bundled').toUpperCase()} — subject to confirmation by a GST professional.`,
        52,
        boxTop + 169,
        { width: leftW - 24 }
      );

    // Right Top: Delivery & Split Schedule
    doc.roundedRect(rightX, boxTop, rightW, 92, 6).fillAndStroke('#FBF7F0', '#E5D8C5');
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(9.5)
      .text('Delivery Schedule', rightX + 10, boxTop + 10);
    doc.fillColor('#231A15').font('Body').fontSize(8);
    doc.text(
      `Lead Time: ${delivery.total_working_days || 0} working days (Prod ${
        delivery.production_days || 0
      }d | Proof ${delivery.proof_days || 0}d | Brand ${delivery.branding_days || 0}d | QC+Transit ${
        (delivery.qc_packing_days || 0) + (delivery.transit_days || 0)
      }d)`,
      rightX + 10,
      boxTop + 26,
      { width: rightW - 20 }
    );
    if (quote.split_delivery?.split_recommended) {
      doc
        .fillColor('#8F3B24')
        .font('Bold')
        .fontSize(7.6)
        .text(
          `Split Note: ${quote.split_delivery.on_time_qty} units in ${quote.split_delivery.on_time_days}d + ${quote.split_delivery.remaining_qty} units in Batch 2.`,
          rightX + 10,
          boxTop + 56,
          { width: rightW - 20 }
        );
    }
    doc
      .fillColor('#4A3B32')
      .font('Body')
      .fontSize(7.2)
      .text('All timelines in working days (excluding Sundays & public holidays).', rightX + 10, boxTop + 74, {
        width: rightW - 20,
      });

    // Right Bottom: ESG & Artisan Impact Box
    const esgY = boxTop + 100;
    doc.roundedRect(rightX, esgY, rightW, 86, 6).fillAndStroke('#EEF5F1', '#B8D4C4');
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(9.5)
      .text('Artisan & ESG Impact (Estimate)', rightX + 10, esgY + 10);
    doc
      .fillColor('#143628')
      .font('Bold')
      .fontSize(8.2)
      .text(
        `Estimated plastic avoided: ${impact.total_plastic_avoided_kg || 0} kg\nEstimated artisan hours supported: ${
          impact.total_artisan_hours || 0
        } hrs`,
        rightX + 10,
        esgY + 28,
        { width: rightW - 20 }
      );
    doc
      .fillColor('#245943')
      .font('Body')
      .fontSize(7)
      .text(
        'Figures are transparent estimates based on catalog sustainability benchmarks.',
        rightX + 10,
        esgY + 60,
        { width: rightW - 20 }
      );

    // QR Code Footer Section
    const qrSectionY = boxTop + 202;
    doc.roundedRect(40, qrSectionY, pageW, 92, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.image(qrBuffer, 52, qrSectionY + 8, { width: 76, height: 76 });
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(10.5)
      .text('Scan for Artisan Impact Passport & Online Quote Approval', 142, qrSectionY + 14);
    doc
      .fillColor('#352922')
      .font('Body')
      .fontSize(8.2)
      .text(
        'Share this QR code or URL with Finance, Brand, and Procurement stakeholders to verify Tamil Nadu artisan stories, GST calculations, and approve or request revisions online:',
        142,
        qrSectionY + 32,
        { width: pageW - 116 }
      );
    doc
      .fillColor('#AE4B2F')
      .font('Bold')
      .fontSize(8)
      .text(impactUrl, 142, qrSectionY + 68, { width: pageW - 116 });

    doc.end();
  });
}

async function generateAndUploadQuotePdf(quote, settings) {
  const pdfBuffer = await generateQuotePdfBuffer(quote, settings);
  const key = `quotes/${quote.quote_number}-v${quote.version || 1}.pdf`;
  const uploaded = await uploadBuffer(pdfBuffer, key, 'application/pdf');
  return {
    pdf_url: uploaded.url,
    key: uploaded.key,
    storage: uploaded.storage,
    size_bytes: pdfBuffer.length,
  };
}

module.exports = {
  generateQuotePdfBuffer,
  generateAndUploadQuotePdf,
};
