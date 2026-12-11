const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { uploadBuffer, getFreshUrl, UPLOADS_DIR } = require('./storageService');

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

async function loadLogoRasterBuffer(logoUrl, logoKey = '') {
  const effectiveUrl = logoKey ? await getFreshUrl(logoKey, logoUrl) : logoUrl;
  if (!effectiveUrl || typeof effectiveUrl !== 'string') return null;
  const trimmed = effectiveUrl.trim();
  if (!trimmed || trimmed.toLowerCase().split('?')[0].endsWith('.svg')) return null;

  try {
    const uploadsMarker = '/uploads/';
    const idx = trimmed.indexOf(uploadsMarker);
    if (idx !== -1) {
      const rel = trimmed.slice(idx + uploadsMarker.length).replace(/^\/+/, '');
      const localPath = path.resolve(UPLOADS_DIR, rel);
      if (localPath.startsWith(path.resolve(UPLOADS_DIR)) && fs.existsSync(localPath)) {
        return await fs.promises.readFile(localPath);
      }
    }

    if (/^https?:\/\//i.test(trimmed)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        const resp = await fetch(trimmed, { signal: controller.signal });
        if (!resp.ok) return null;
        const ct = resp.headers.get('content-type') || '';
        if (ct.includes('svg')) return null;
        return Buffer.from(await resp.arrayBuffer());
      } finally {
        clearTimeout(timeout);
      }
    }
  } catch (err) {
    console.warn('Could not load logo proof for PDF:', err.message);
  }
  return null;
}

async function generateQuotePdfBuffer(quote, settings) {
  const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  const impactUrl = `${frontendBase}/impact/${quote.share_token || quote._id}`;
  const [qrBuffer, logoBuffer] = await Promise.all([
    QRCode.toBuffer(impactUrl, {
      width: 140,
      margin: 1,
      color: {
        dark: '#1E4D3B',
        light: '#FAF5EC',
      },
    }),
    loadLogoRasterBuffer(quote.logo_url, quote.logo_key),
  ]);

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
    doc.rect(40, 34, pageW, 64).fill('#1E4D3B');
    doc.fillColor('#FAF5EC').font('Bold').fontSize(17).text('KOTTRAVAI', 54, 46);
    doc
      .font('Body')
      .fontSize(9.2)
      .text('Women-Led Handcrafted Sustainable Corporate Gifting · Coimbatore, Tamil Nadu', 54, 67);
    doc
      .font('Bold')
      .fontSize(11)
      .fillColor('#F9E1D8')
      .text('PROFORMA QUOTATION', 40, 46, { width: pageW - 14, align: 'right' });
    doc
      .font('Body')
      .fontSize(9)
      .fillColor('#FAF5EC')
      .text(`Status: ${String(quote.status || 'RELEASED').toUpperCase()}`, 40, 65, {
        width: pageW - 14,
        align: 'right',
      });

    // Metadata Box
    const metaY = 106;
    doc.roundedRect(40, metaY, pageW, 62, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.fillColor('#231A15').font('Bold').fontSize(8.8);
    doc.text(`Quote #: ${quote.quote_number} (v${quote.version || 1})`, 52, metaY + 9);
    doc.text(`Client: ${quote.client_name || 'Corporate Client'}`, 52, metaY + 25);
    const hasTiers = Array.isArray(quote.tiers) && quote.tiers.length > 0;
    const recipientSummary = hasTiers
      ? `Multi-Tier (${quote.tiers.map((t) => `${t.tier_label}: ${t.quantity}`).join(' + ')})`
      : quote.recipient_type === 'client'
        ? 'Business Client (194R check)'
        : 'Employee (Perquisite check)';
    doc.text(`Recipient: ${recipientSummary}`, 52, metaY + 41, { width: 255, ellipsis: true });

    doc.font('Body').fontSize(8.8);
    doc.text(`Issue Date: ${formatDateIndia(issueDate)}`, 315, metaY + 9);
    doc.text(`Valid For: ${validityDays} days from issue`, 315, metaY + 25);
    doc.text(
      `Destination: ${pricing.destination_state || 'Tamil Nadu'} (${quote.quantity} hampers)`,
      315,
      metaY + 41
    );

    // Itemized Table Header
    let y = metaY + 74;
    doc.rect(40, y, pageW, 22).fill('#C45C3E');
    doc.fillColor('#FFFFFF').font('Bold').fontSize(7.8);
    doc.text('Product & Artisan Group', 46, y + 7, { width: 174 });
    doc.text('HSN', 222, y + 7, { width: 34 });
    doc.text('Slab / GST', 258, y + 7, { width: 64 });
    doc.text('Box', 324, y + 7, { width: 26, align: 'right' });
    doc.text('Unit Price', 354, y + 7, { width: 62, align: 'right' });
    doc.text('Tot Qty', 420, y + 7, { width: 42, align: 'right' });
    doc.text('Line Total', 466, y + 7, { width: 82, align: 'right' });
    y += 23;

    const hasMultiTiers = Array.isArray(quote.tiers) && quote.tiers.length > 0;

    function drawTableRow(item, rowQty, idx) {
      if (y > 740) {
        doc.addPage();
        y = 40;
      }
      const rowH = 27;
      if (idx % 2 === 1) {
        doc.rect(40, y, pageW, rowH).fill('#FBF7F0');
      }
      const lineTotalPaise =
        (item.unit_price_paise || 0) * (item.qty_per_hamper || 1) * (rowQty || 1);

      const basePrice = item.base_price_paise || item.unit_price_paise;
      let slabLabel = `Base · ${item.gst_rate}%`;
      if (item.admin_price_override) {
        slabLabel = `Admin · ${item.gst_rate}%`;
      } else if (basePrice > item.unit_price_paise) {
        const pctOff = Math.round(((basePrice - item.unit_price_paise) / basePrice) * 100);
        slabLabel = `Slab -${pctOff}% · ${item.gst_rate}%`;
      }

      doc.fillColor('#231A15').font('Bold').fontSize(8).text(item.name, 46, y + 4, {
        width: 174,
        ellipsis: true,
      });
      doc
        .fillColor('#4A3B32')
        .font('Body')
        .fontSize(7.1)
        .text(`${item.artisan_group}`, 46, y + 15, { width: 174, ellipsis: true });

      doc.fillColor('#231A15').font('Body').fontSize(7.8);
      doc.text(String(item.hsn || '-'), 222, y + 8, { width: 34 });
      doc.text(slabLabel, 258, y + 8, { width: 64 });
      doc.text(String(item.qty_per_hamper || 1), 324, y + 8, { width: 26, align: 'right' });
      doc.text(formatPaiseINR(item.unit_price_paise), 354, y + 8, { width: 62, align: 'right' });
      doc.text(String((item.qty_per_hamper || 1) * (rowQty || 1)), 420, y + 8, {
        width: 42,
        align: 'right',
      });
      doc.font('Bold').text(formatPaiseINR(lineTotalPaise), 466, y + 8, {
        width: 82,
        align: 'right',
      });

      y += rowH;
    }

    if (hasMultiTiers) {
      quote.tiers.forEach((tier, tIdx) => {
        if (y > 700) {
          doc.addPage();
          y = 40;
        }
        const tierPricing = tier.pricing || {};
        doc.rect(40, y, pageW, 19).fill('#E9DEC9');
        doc
          .fillColor('#1E4D3B')
          .font('Bold')
          .fontSize(7.8)
          .text(
            `TIER ${tIdx + 1}: ${tier.tier_label || `Tier ${tIdx + 1}`} · ${tier.quantity} hampers (${
              tier.recipient_type === 'client' ? 'Business Client' : 'Employee'
            })`,
            46,
            y + 5,
            { width: 310, ellipsis: true }
          );
        doc
          .fillColor('#231A15')
          .font('Bold')
          .fontSize(7.6)
          .text(
            `Unit: ${formatPaiseINR(tierPricing.final_unit_paise)} | Subtotal: ${formatPaiseINR(
              tierPricing.grand_total_paise
            )}`,
            310,
            y + 5,
            { width: pageW - 318, align: 'right' }
          );
        y += 20;
        (tier.items || []).forEach((item, idx) => drawTableRow(item, tier.quantity, idx));
      });
    } else {
      const items = Array.isArray(quote.items) ? quote.items : [];
      items.forEach((item, idx) => drawTableRow(item, quote.quantity, idx));
    }

    doc.moveTo(40, y + 2).lineTo(40 + pageW, y + 2).stroke('#D8C8B4');
    y += 10;

    if (y > 490) {
      doc.addPage();
      y = 40;
    }

    // Cost & Tax Summary Box (Left) + Delivery & ESG Box (Right)
    const boxTop = y;
    const leftW = 278;
    const rightX = 40 + leftW + 12;
    const rightW = pageW - leftW - 12;

    const complianceLines = [
      `GST Mode: ${String(pricing.gst_mode || 'bundled').toUpperCase()} — subject to GST professional review.`,
    ];
    if (pricing.tax_optimization?.has_mixed_gst_trap && pricing.tax_optimization?.total_tax_savings_paise > 0) {
      complianceLines.push(
        `Mixed-GST Alert: Itemised HSN saves ${formatPaiseINR(pricing.tax_optimization.total_tax_savings_paise)}.`
      );
    }
    if (pricing.compliance?.employee_perquisite_alert) {
      complianceLines.push(
        'Employee Tax: Exceeds ₹5,000 income-tax perquisite limit (GST ₹50,000/yr gift threshold is separate).'
      );
    }
    if (pricing.compliance?.client_tds_194r_alert) {
      complianceLines.push(
        'Client Tax: Exceeds ₹20,000 Sec 194R threshold (10% TDS advisory applies).'
      );
    }

    const leftBoxH = 172 + complianceLines.length * 11;

    doc.roundedRect(40, boxTop, leftW, leftBoxH, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.fillColor('#1E4D3B').font('Bold').fontSize(9.5).text('Cost & GST Summary', 52, boxTop + 10);

    const taxSplit = pricing.tax_split || {};
    const rows = hasMultiTiers
      ? [
          ['Order Structure', `${quote.tiers.length} Tiers · ${quote.quantity} total hampers`],
          ['Eco Packaging (per hamper)', formatPaiseINR(pricing.packaging_paise)],
          [
            `Branding (${pricing.branding_method || 'none'})`,
            `${formatPaiseINR(pricing.branding_per_unit_paise)}/unit`,
          ],
          [
            'One-Time Setup + Freight',
            `${formatPaiseINR((pricing.setup_fee_paise || 0) + (pricing.freight_paise || 0))} combined`,
          ],
          ['Combined Pre-Tax Total', formatPaiseINR(pricing.combined_pre_tax_total_paise)],
          [
            `Combined GST (${taxSplit.type || 'GST'})`,
            formatPaiseINR(pricing.combined_gst_total_paise),
          ],
          ['Weighted Avg Unit (incl. GST)', formatPaiseINR(pricing.final_unit_paise)],
        ]
      : [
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
          taxSplit.type === 'CGST + SGST'
            ? [
                `CGST + SGST (${pricing.max_gst_rate}% total)`,
                `${formatPaiseINR(taxSplit.cgst_paise)} + ${formatPaiseINR(taxSplit.sgst_paise)}`,
              ]
            : [
                `IGST (${pricing.max_gst_rate || 5}% inter-state)`,
                formatPaiseINR(taxSplit.igst_paise ?? pricing.active_gst_paise),
              ],
          ['Final Unit Price (incl. GST)', formatPaiseINR(pricing.final_unit_paise)],
        ];

    let ry = boxTop + 26;
    rows.forEach(([label, val], idx) => {
      const isStrong = idx === 4 || idx === 6;
      doc
        .fillColor('#352922')
        .font(isStrong ? 'Bold' : 'Body')
        .fontSize(7.8)
        .text(label, 52, ry, { width: 155 });
      doc
        .fillColor('#231A15')
        .font('Bold')
        .fontSize(7.8)
        .text(val, 206, ry, { width: 100, align: 'right' });
      ry += 15;
    });

    // Grand Total highlight strip
    const grandY = boxTop + 134;
    doc.rect(48, grandY, leftW - 16, 22).fill('#1E4D3B');
    doc.fillColor('#FAF5EC').font('Bold').fontSize(9.2).text(
      `GRAND TOTAL (${quote.quantity} hampers)`,
      56,
      grandY + 6
    );
    doc.text(formatPaiseINR(pricing.grand_total_paise), 48, grandY + 6, {
      width: leftW - 24,
      align: 'right',
    });

    let noteY = grandY + 28;
    complianceLines.forEach((line) => {
      doc
        .fillColor('#4A3B32')
        .font('Body')
        .fontSize(6.6)
        .text(line, 52, noteY, { width: leftW - 24 });
      noteY += 11;
    });

    // Right Top: Delivery & Split Schedule
    const splitBoxH = quote.split_delivery?.split_recommended ? 114 : 90;
    doc.roundedRect(rightX, boxTop, rightW, splitBoxH, 6).fillAndStroke('#FBF7F0', '#E5D8C5');
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(9.5)
      .text('Delivery & Split Schedule', rightX + 10, boxTop + 10);
    doc.fillColor('#231A15').font('Body').fontSize(7.8);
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
      const sp = quote.split_delivery;
      doc
        .fillColor('#8F3B24')
        .font('Bold')
        .fontSize(7.4)
        .text(
          `Split Plan (${sp.total_requested_qty || quote.quantity + sp.remaining_qty} total): Batch 1 = ${sp.on_time_qty} units in ${sp.on_time_days}d (${formatPaiseINR(
            sp.batch1_total_paise ?? sp.batch1_pricing?.grand_total_paise
          )}) + Batch 2 = ${sp.remaining_qty} units in ${sp.remaining_days}d (${formatPaiseINR(
            sp.batch2_total_paise ?? sp.batch2_pricing?.grand_total_paise
          )}) | Combined: ${formatPaiseINR(sp.combined_total_paise)}.`,
          rightX + 10,
          boxTop + 54,
          { width: rightW - 20 }
        );
    }
    doc
      .fillColor('#4A3B32')
      .font('Body')
      .fontSize(7)
      .text(
        'All timelines in working days (excluding Sundays & public holidays).',
        rightX + 10,
        boxTop + splitBoxH - 16,
        { width: rightW - 20 }
      );

    // Right Bottom: ESG & Artisan Impact Box
    const esgY = boxTop + splitBoxH + 8;
    const esgH = Math.max(76, leftBoxH - splitBoxH - 8);
    doc.roundedRect(rightX, esgY, rightW, esgH, 6).fillAndStroke('#EEF5F1', '#B8D4C4');
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(9.5)
      .text('Artisan & ESG Impact (Estimate)', rightX + 10, esgY + 10);
    doc
      .fillColor('#143628')
      .font('Bold')
      .fontSize(8)
      .text(
        `Estimated plastic avoided: ${impact.total_plastic_avoided_kg || 0} kg\nEstimated artisan hours supported: ${
          impact.total_artisan_hours || 0
        } hrs`,
        rightX + 10,
        esgY + 27,
        { width: rightW - 20 }
      );
    doc
      .fillColor('#245943')
      .font('Body')
      .fontSize(6.8)
      .text(
        'Figures are transparent estimates based on catalog sustainability benchmarks.',
        rightX + 10,
        esgY + esgH - 22,
        { width: rightW - 20 }
      );

    // QR Code & Approved Logo Proof Footer Section
    const qrSectionY = boxTop + Math.max(leftBoxH, splitBoxH + 8 + esgH) + 12;
    doc.roundedRect(40, qrSectionY, pageW, 90, 6).fillAndStroke('#FAF5EC', '#E5D8C5');
    doc.image(qrBuffer, 50, qrSectionY + 7, { width: 76, height: 76 });

    const textColW = logoBuffer ? pageW - 236 : pageW - 114;
    doc
      .fillColor('#1E4D3B')
      .font('Bold')
      .fontSize(10)
      .text('Scan for Artisan Impact Passport & Approval', 136, qrSectionY + 12, {
        width: textColW,
      });
    doc
      .fillColor('#352922')
      .font('Body')
      .fontSize(7.8)
      .text(
        'Share this QR code or link with Finance, Brand & Procurement to verify Tamil Nadu artisan stories, GST calculations, and approve or request revisions online:',
        136,
        qrSectionY + 28,
        { width: textColW }
      );
    doc
      .fillColor('#AE4B2F')
      .font('Bold')
      .fontSize(7.4)
      .text(impactUrl, 136, qrSectionY + 66, { width: textColW });

    if (logoBuffer) {
      const logoBoxX = 40 + pageW - 118;
      doc
        .roundedRect(logoBoxX, qrSectionY + 8, 108, 74, 4)
        .fillAndStroke('#FFFFFF', '#D8C8B4');
      doc
        .fillColor('#1E4D3B')
        .font('Bold')
        .fontSize(6.8)
        .text('BRANDING LOGO PROOF', logoBoxX + 6, qrSectionY + 13, {
          width: 96,
          align: 'center',
        });
      doc.image(logoBuffer, logoBoxX + 10, qrSectionY + 24, {
        fit: [88, 50],
        align: 'center',
        valign: 'center',
      });
    }

    doc.end();
  });
}

async function generateAndUploadQuotePdf(quote, settings) {
  const pdfBuffer = await generateQuotePdfBuffer(quote, settings);
  const key = `quotes/${quote.quote_number}-v${quote.version || 1}.pdf`;
  const uploaded = await uploadBuffer(pdfBuffer, key, 'application/pdf');
  return {
    pdf_url: uploaded.url,
    pdf_key: uploaded.key,
    key: uploaded.key,
    storage: uploaded.storage,
    size_bytes: pdfBuffer.length,
  };
}

module.exports = {
  generateQuotePdfBuffer,
  generateAndUploadQuotePdf,
};
