import type { Policies } from '@/services/policies'
import type { Order, PickList, Product, Sale } from '@/services/schemas'
import { fmtDateTime, fmtPKR } from '@/lib/format'
import { barcodeSvg } from '@/lib/barcode'
import type { DailySettlementRecord, StockIssueVoucher } from '@/modules/distribution/VanDistribution'

/** Base CSS styling for executive enterprise print documents (A4 / A5 / Thermal) */
const BASE_PRINT_CSS = `
  @page { margin: 8mm; size: auto; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 11px;
    line-height: 1.4;
  }
  .doc-container {
    max-width: 800px;
    margin: 0 auto;
    padding: 12px;
    background: #ffffff;
  }
  .header-table {
    width: 100%;
    border-bottom: 2px solid #1e40af;
    padding-bottom: 8px;
    margin-bottom: 12px;
  }
  .company-title {
    font-size: 18px;
    font-weight: 800;
    color: #1e40af;
    letter-spacing: -0.5px;
    text-transform: uppercase;
  }
  .doc-title {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    text-align: right;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .meta-box {
    width: 100%;
    margin-bottom: 12px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    border-radius: 4px;
    padding: 8px 10px;
  }
  .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
  }
  .items-table th {
    background: #f1f5f9;
    color: #334155;
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 6px 8px;
    border: 1px solid #cbd5e1;
  }
  .items-table td {
    padding: 6px 8px;
    border: 1px solid #e2e8f0;
    font-size: 10.5px;
  }
  .items-table tr:nth-child(even) {
    background: #fafafa;
  }
  .text-start { text-align: left; }
  .text-center { text-align: center; }
  .text-end { text-align: right; }
  .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  .font-bold { font-weight: 700; }
  .totals-table {
    width: 260px;
    margin-left: auto;
    border-collapse: collapse;
    margin-bottom: 12px;
  }
  .totals-table td {
    padding: 4px 8px;
    font-size: 11px;
  }
  .grand-total {
    border-top: 2px solid #0f172a;
    border-bottom: 2px solid #0f172a;
    font-size: 13px !important;
    font-weight: 800;
    color: #1e40af;
  }
  .signature-box {
    margin-top: 24px;
    display: flex;
    justify-content: space-between;
    padding-top: 12px;
  }
  .sign-line {
    width: 160px;
    border-top: 1px solid #94a3b8;
    text-align: center;
    font-size: 9px;
    font-weight: 600;
    color: #475569;
    padding-top: 4px;
  }
  .terms-text {
    font-size: 8.5px;
    color: #64748b;
    border-top: 1px dashed #cbd5e1;
    padding-top: 8px;
    margin-top: 12px;
    white-space: pre-line;
  }
  .qr-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 9px;
    color: #475569;
    margin-top: 8px;
  }
`

/**
 * 1. Executive Sales Invoice HTML Template (#INV / POS)
 */
export function executiveInvoiceHtml(sale: Sale, p: Policies, opts: { copy?: boolean } = {}): string {
  const isReturn = sale.type === 'return'
  const isQuotation = sale.type === 'quotation'
  const title = isReturn ? 'CREDIT NOTE' : isQuotation ? 'PROFORMA QUOTATION' : 'TAX INVOICE'
  const accent = isReturn ? '#dc2626' : isQuotation ? '#0284c7' : '#1e40af'

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title} - ${sale.no}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container">
    <!-- Header -->
    <table class="header-table" style="border-bottom-color: ${accent}">
      <tr>
        <td style="width: 60%; vertical-align: top;">
          <div class="company-title" style="color: ${accent}">${p.company.name}</div>
          <div style="font-size: 10px; color: #475569; margin-top: 2px;">${p.company.tagline || 'Leading Genuine Auto Parts & Lubricants Distributor'}</div>
          <div style="font-size: 9px; color: #64748b; margin-top: 2px;">
            ${p.company.address || 'Badami Bagh / Montgomery Road Auto Market, Lahore, Pakistan'}<br>
            Phone: ${p.company.phone || '042-37654321'} · Email: info@haseebautos.com
          </div>
          ${p.taxProfile.ntn ? `<div style="font-size: 9.5px; font-weight: 700; color: #1e293b; margin-top: 3px;">NTN: ${p.taxProfile.ntn} ${p.taxProfile.strn ? `· STRN: ${p.taxProfile.strn}` : ''}</div>` : ''}
        </td>
        <td style="width: 40%; vertical-align: top; text-align: right;">
          <div class="doc-title" style="color: ${accent}">${title}${opts.copy ? ' (DUPLICATE)' : ''}</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace; color: #0f172a; margin-top: 3px;">${sale.no}</div>
          <div style="font-size: 9.5px; color: #64748b; margin-top: 2px;">Date: ${fmtDateTime(sale.ts)}</div>
          <div style="font-size: 9.5px; color: #64748b;">Cashier: ${sale.user.split(' (')[0]} · Branch: ${sale.branchId.toUpperCase()}</div>
        </td>
      </tr>
    </table>

    <!-- Customer Information Box -->
    <div class="meta-box">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="width: 50%; vertical-align: top;">
            <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700;">Customer Details:</div>
            <div style="font-size: 12px; font-weight: 700; color: #0f172a; margin-top: 2px;">${sale.customerName}</div>
            <div style="font-size: 9.5px; color: #475569;">Customer ID: <span class="font-mono">${sale.customerId}</span></div>
          </td>
          <td style="width: 50%; vertical-align: top; text-align: right;">
            <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700;">Payment & Order Terms:</div>
            <div style="font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 2px;">
              Paid via: ${sale.payments.map((p) => p.method.toUpperCase()).join(' + ') || 'CASH'}
            </div>
            ${sale.salesperson ? `<div style="font-size: 9.5px; color: #475569;">Salesperson: <strong>${sale.salesperson}</strong></div>` : ''}
          </td>
        </tr>
      </table>
    </div>

    <!-- Items Table -->
    <table class="items-table">
      <thead>
        <tr>
          <th class="text-center" style="width: 30px;">#</th>
          <th class="text-start">Item Description & Specification</th>
          <th class="text-start" style="width: 110px;">Part / SKU</th>
          <th class="text-end" style="width: 75px;">Unit Rate</th>
          <th class="text-end" style="width: 45px;">Qty</th>
          <th class="text-end" style="width: 65px;">Disc</th>
          <th class="text-end" style="width: 85px;">Total (PKR)</th>
        </tr>
      </thead>
      <tbody>
        ${sale.lines.map((l, i) => `
          <tr>
            <td class="text-center font-mono">${i + 1}</td>
            <td class="font-bold text-start">${l.name}</td>
            <td class="font-mono text-start">${l.sku}</td>
            <td class="text-end font-mono">${fmtPKR(l.price, { symbol: false })}</td>
            <td class="text-end font-bold font-mono">${l.qty}</td>
            <td class="text-end font-mono text-muted">${l.discount ? fmtPKR(l.discount, { symbol: false }) : '0'}</td>
            <td class="text-end font-mono font-bold">${fmtPKR(l.qty * l.price - l.discount, { symbol: false })}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Totals Table -->
    <table class="totals-table">
      <tr>
        <td class="text-start text-muted">Subtotal:</td>
        <td class="text-end font-mono font-semibold">${fmtPKR(sale.subtotal, { symbol: false })}</td>
      </tr>
      ${sale.discount > 0 ? `
      <tr>
        <td class="text-start" style="color: #ea580c;">Discount:</td>
        <td class="text-end font-mono" style="color: #ea580c;">-${fmtPKR(sale.discount, { symbol: false })}</td>
      </tr>` : ''}
      ${sale.salesTax ? `
      <tr>
        <td class="text-start text-muted">Sales Tax (GST 18%):</td>
        <td class="text-end font-mono">${fmtPKR(sale.salesTax, { symbol: false })}</td>
      </tr>` : ''}
      <tr class="grand-total" style="border-top-color: ${accent}; border-bottom-color: ${accent};">
        <td class="text-start">GRAND TOTAL:</td>
        <td class="text-end font-mono" style="color: ${accent}">Rs ${fmtPKR(sale.total, { symbol: false })}</td>
      </tr>
      ${sale.tendered ? `
      <tr>
        <td class="text-start text-muted">Cash Tendered:</td>
        <td class="text-end font-mono">${fmtPKR(sale.tendered, { symbol: false })}</td>
      </tr>` : ''}
      ${sale.change ? `
      <tr>
        <td class="text-start text-muted">Change Returned:</td>
        <td class="text-end font-mono">${fmtPKR(sale.change, { symbol: false })}</td>
      </tr>` : ''}
    </table>

    <!-- FBR Fiscal Strip -->
    ${sale.fiscal?.fbrNo ? `
    <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 4px; padding: 6px 10px; margin-bottom: 12px; font-size: 9.5px; color: #166534; display: flex; justify-content: space-between; align-items: center;">
      <span><strong>FBR POS Invoice #:</strong> <span class="font-mono">${sale.fiscal.fbrNo}</span></span>
      <span style="font-weight: 700;">Verified FBR Tier-1 Integration</span>
    </div>` : ''}

    <!-- Terms & Signature -->
    <div class="terms-text">
      <strong>Terms & Conditions:</strong>
      1. Goods once sold can only be returned or exchanged within 7 days upon presentation of this original invoice.
      2. Electrical parts, sensors, and globes carry strictly manufacturer warranty and are tested before delivery.
      3. For warranty verification, scan QR code or visit haseebautos.com/verify/${sale.no}.
    </div>

    <div class="signature-box">
      <div class="sign-line">Customer Signature</div>
      <div class="sign-line">Authorized Signatory & Stamp</div>
    </div>
  </div>
</body>
</html>`
}

/**
 * 2. Delivery Challan HTML Template (#DC)
 */
export function deliveryChallanHtml(order: Order, p: Policies): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Delivery Challan - ${order.id}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container">
    <table class="header-table" style="border-bottom-color: #0284c7">
      <tr>
        <td style="width: 60%;">
          <div class="company-title" style="color: #0284c7">${p.company.name}</div>
          <div style="font-size: 10px; color: #475569;">Central Warehouse & Logistics Hub · Lahore, Pakistan</div>
          <div style="font-size: 9px; color: #64748b;">Helpline: 042-37654321 · Dispatch Desk</div>
        </td>
        <td style="width: 40%; text-align: right;">
          <div class="doc-title" style="color: #0284c7">DELIVERY CHALLAN</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace;">CHAL-${order.id}</div>
          <div style="font-size: 9.5px; color: #64748b;">Order Ref: #${order.id}</div>
          <div style="font-size: 9.5px; color: #64748b;">Date: ${new Date().toLocaleDateString('en-GB')}</div>
        </td>
      </tr>
    </table>

    <div class="meta-box">
      <table style="width: 100%;">
        <tr>
          <td style="width: 50%; vertical-align: top;">
            <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700;">Consignee (Deliver To):</div>
            <div style="font-size: 12px; font-weight: 700; color: #0f172a; margin-top: 2px;">${order.customerName}</div>
            <div style="font-size: 10px; color: #334155;">Destination: ${order.address || order.city || 'Lahore'}</div>
            <div style="font-size: 9.5px; color: #475569;">Contact: <span class="font-mono">${order.phone || '0300-1234567'}</span></div>
          </td>
          <td style="width: 50%; vertical-align: top; text-align: right;">
            <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700;">Carrier / Transport Details:</div>
            <div style="font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 2px;">
              Courier / Vehicle: ${order.courier || 'Company Route Van'}
            </div>
            <div style="font-size: 9.5px; color: #475569;">CN / Tracking #: <span class="font-mono">${order.trackingNo || 'TRK-PENDING'}</span></div>
            <div style="font-size: 9.5px; color: #475569;">Payment: <strong>${order.paymentStatus === 'cod' ? `COD (Collect Rs ${fmtPKR(order.total, { symbol: false })})` : 'PREPAID'}</strong></div>
          </td>
        </tr>
      </table>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="text-center" style="width: 35px;">#</th>
          <th class="text-start">Part Name & Specifications</th>
          <th class="text-start" style="width: 130px;">SKU Code</th>
          <th class="text-center" style="width: 65px;">Rack</th>
          <th class="text-end" style="width: 80px;">Dispatched Qty</th>
        </tr>
      </thead>
      <tbody>
        ${order.lines.map((l, i) => `
          <tr>
            <td class="text-center font-mono">${i + 1}</td>
            <td class="font-bold text-start">${l.name}</td>
            <td class="font-mono text-start">${l.sku}</td>
            <td class="text-center font-mono text-muted">${l.rack || 'A1'}</td>
            <td class="text-end font-mono font-bold">${l.picked || l.qty} pcs</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="terms-text">
      <strong>Transit Declaration:</strong>
      This delivery challan accompanies goods legally dispatched from Haseeb Autos warehouse. The carrier is authorized to transport the items listed above to the specified consignee.
    </div>

    <div class="signature-box" style="margin-top: 36px;">
      <div class="sign-line">Dispatch Officer</div>
      <div class="sign-line">Driver / Carrier Signature</div>
      <div class="sign-line">Receiver Signature & Stamp</div>
    </div>
  </div>
</body>
</html>`
}

/**
 * 3. Warehouse Security Gate Pass HTML Template (#GP)
 */
export function gatePassHtml(data: { passNo: string; vehicleNo: string; driverName: string; destination: string; totalCartons: number; purpose: string; refDoc: string }, p: Policies): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Gate Pass - ${data.passNo}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container" style="max-width: 650px;">
    <table class="header-table" style="border-bottom-color: #dc2626;">
      <tr>
        <td style="width: 65%;">
          <div class="company-title" style="color: #dc2626;">HASEEB AUTOS · WAREHOUSE SECURITY</div>
          <div style="font-size: 10px; color: #475569;">Central Warehouse Gate 1 · Material Clearance Desk</div>
        </td>
        <td style="width: 35%; text-align: right;">
          <div class="doc-title" style="color: #dc2626;">GATE PASS</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace;">${data.passNo}</div>
          <div style="font-size: 9px; color: #64748b;">${new Date().toLocaleString()}</div>
        </td>
      </tr>
    </table>

    <div class="meta-box">
      <table style="width: 100%; font-size: 11px;">
        <tr>
          <td style="padding: 4px 0;"><strong>Vehicle Reg #:</strong> <span class="font-mono font-bold">${data.vehicleNo}</span></td>
          <td style="padding: 4px 0;"><strong>Driver / Salesman:</strong> ${data.driverName}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0;"><strong>Destination / Route:</strong> ${data.destination}</td>
          <td style="padding: 4px 0;"><strong>Purpose:</strong> ${data.purpose}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0;"><strong>Reference Document:</strong> <span class="font-mono">${data.refDoc}</span></td>
          <td style="padding: 4px 0;"><strong>Total Cartons / Packages:</strong> <span class="font-bold font-mono" style="font-size: 13px;">${data.totalCartons} Cartons</span></td>
        </tr>
      </table>
    </div>

    <div style="padding: 10px; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 4px; font-size: 9.5px; color: #9f1239; margin-bottom: 20px;">
      <strong>Security Checkpoint Directive:</strong>
      Security personnel must inspect vehicle cargo space, verify that physical package count matches ${data.totalCartons} cartons, and ensure gate exit timestamp is logged in gate book.
    </div>

    <div class="signature-box" style="margin-top: 40px;">
      <div class="sign-line">Storekeeper Clearance</div>
      <div class="sign-line">Driver Acknowledgment</div>
      <div class="sign-line">Gate Security Officer</div>
    </div>
  </div>
</body>
</html>`
}

/**
 * 4. Stock Issue Voucher HTML Template (#SIV) for Route Vans
 */
export function stockIssueVoucherHtml(v: StockIssueVoucher, p: Policies): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Stock Issue Voucher - ${v.id}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container">
    <table class="header-table" style="border-bottom-color: #7c3aed;">
      <tr>
        <td style="width: 60%;">
          <div class="company-title" style="color: #7c3aed;">HASEEB AUTOS · FIELD DISTRIBUTION</div>
          <div style="font-size: 10px; color: #475569;">Central Warehouse to Mobile Van Custody Transfer</div>
          <div style="font-size: 9px; color: #64748b;">Internal Non-Revenue Asset Transfer</div>
        </td>
        <td style="width: 40%; text-align: right;">
          <div class="doc-title" style="color: #7c3aed;">STOCK ISSUE VOUCHER</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace;">${v.id}</div>
          <div style="font-size: 9.5px; color: #64748b;">Date: ${fmtDateTime(v.ts)}</div>
          <div style="font-size: 9.5px; color: #64748b;">Gate Pass: ${v.gatePassNo} · Challan: ${v.challanNo}</div>
        </td>
      </tr>
    </table>

    <div class="meta-box">
      <table style="width: 100%;">
        <tr>
          <td style="width: 50%;">
            <div>Source: <strong>Central Warehouse (WH)</strong></div>
            <div>Target Mobile Location: <strong>${v.vanName}</strong></div>
          </td>
          <td style="width: 50%; text-align: right;">
            <div>Salesman in Custody: <strong>${v.salesman}</strong></div>
            <div>Total Units Loaded: <strong class="font-mono text-sm">${v.totalUnits} units</strong></div>
          </td>
        </tr>
      </table>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="text-center" style="width: 30px;">#</th>
          <th class="text-start">Automotive Part Name</th>
          <th class="text-start" style="width: 120px;">SKU Code</th>
          <th class="text-end" style="width: 65px;">Quantity</th>
          <th class="text-end" style="width: 80px;">Unit Cost</th>
          <th class="text-end" style="width: 90px;">Total Value</th>
        </tr>
      </thead>
      <tbody>
        ${v.lines.map((l, i) => `
          <tr>
            <td class="text-center font-mono">${i + 1}</td>
            <td class="font-bold text-start">${l.name}</td>
            <td class="font-mono text-start">${l.sku}</td>
            <td class="text-end font-bold font-mono">${l.qty} pcs</td>
            <td class="text-end font-mono">${fmtPKR(l.unitCost, { symbol: false })}</td>
            <td class="text-end font-bold font-mono">${fmtPKR(l.qty * l.unitCost, { symbol: false })}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <table class="totals-table">
      <tr class="grand-total" style="border-top-color: #7c3aed; border-bottom-color: #7c3aed;">
        <td class="text-start">TOTAL STOCK VALUATION:</td>
        <td class="text-end font-mono" style="color: #7c3aed;">Rs ${fmtPKR(v.totalValue, { symbol: false })}</td>
      </tr>
    </table>

    <div class="terms-text">
      <strong>Custody Transfer Legal Notice:</strong>
      This document certifies that ${v.totalUnits} units of automotive parts have been loaded from Central Warehouse into ${v.vanName}. The assigned salesman (${v.salesman}) assumes full physical and legal custody for the inventory. Stock remains an active company asset until billed to retail customers or returned at daily settlement.
    </div>

    <div class="signature-box" style="margin-top: 36px;">
      <div class="sign-line">Warehouse Issuing Officer</div>
      <div class="sign-line">Salesman Custody Acknowledgment</div>
      <div class="sign-line">Auditor / Security Stamp</div>
    </div>
  </div>
</body>
</html>`
}

/**
 * 5. Daily Settlement Sheet HTML Template (#DS)
 */
export function dailySettlementHtml(s: DailySettlementRecord, p: Policies): string {
  const isShortage = s.discrepancy < 0
  const isSurplus = s.discrepancy > 0

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Daily Settlement Sheet - ${s.id}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container">
    <table class="header-table" style="border-bottom-color: #059669;">
      <tr>
        <td style="width: 60%;">
          <div class="company-title" style="color: #059669;">HASEEB AUTOS · ROUTE RECONCILIATION</div>
          <div style="font-size: 10px; color: #475569;">Daily Route Van Stock & Cash Settlement Desk</div>
        </td>
        <td style="width: 40%; text-align: right;">
          <div class="doc-title" style="color: #059669;">DAILY SETTLEMENT</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace;">${s.id}</div>
          <div style="font-size: 9.5px; color: #64748b;">Date: ${s.date} · ${fmtDateTime(s.ts)}</div>
        </td>
      </tr>
    </table>

    <div class="meta-box">
      <table style="width: 100%;">
        <tr>
          <td>Van / Vehicle: <strong>${s.vanName}</strong></td>
          <td style="text-align: right;">Salesman: <strong>${s.salesman}</strong></td>
        </tr>
      </table>
    </div>

    <div style="font-size: 11px; font-weight: 700; color: #0f172a; margin-bottom: 6px;">1. PHYSICAL STOCK INVENTORY RECONCILIATION</div>
    <table class="items-table">
      <thead>
        <tr>
          <th class="text-start">Metric / Transaction</th>
          <th class="text-end" style="width: 100px;">Units Tally</th>
          <th class="text-start" style="width: 250px;">Audit Notes</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Morning Stock Issued from Warehouse</td>
          <td class="text-end font-bold font-mono">${s.stockIssued}</td>
          <td class="text-muted">Issued under verified Stock Issue Voucher</td>
        </tr>
        <tr>
          <td>Units Invoiced / Sold on Route</td>
          <td class="text-end font-bold font-mono" style="color: #1e40af;">-${s.unitsSold}</td>
          <td class="text-muted">Confirmed on field sales invoices</td>
        </tr>
        <tr>
          <td>Customer Returns Accepted</td>
          <td class="text-end font-bold font-mono" style="color: #16a34a;">+${s.customerReturns}</td>
          <td class="text-muted">Resaleable returns inspected into van custody</td>
        </tr>
        <tr>
          <td>Damaged in Transit / Leaking</td>
          <td class="text-end font-bold font-mono" style="color: #dc2626;">-${s.damagedUnits}</td>
          <td class="text-muted">Quarantined for supplier claim inspection</td>
        </tr>
        <tr style="background: #f8fafc; font-weight: 700;">
          <td>Expected Physical Remaining (Issued - Sold + Returns - Damaged)</td>
          <td class="text-end font-bold font-mono" style="font-size: 12px; color: #1e40af;">${s.expectedRemaining} units</td>
          <td class="font-bold">Calculated expected stock</td>
        </tr>
        <tr style="background: #ffffff; font-weight: 700;">
          <td>Physical Stock Counted at Warehouse Dock</td>
          <td class="text-end font-bold font-mono" style="font-size: 12px;">${s.physicalCounted} units</td>
          <td>Physically counted and verified by Storekeeper</td>
        </tr>
        <tr style="background: ${isShortage ? '#fff1f2' : isSurplus ? '#fefce8' : '#f0fdf4'}; font-weight: 800;">
          <td style="color: ${isShortage ? '#dc2626' : '#166534'};">INVENTORY DISCREPANCY:</td>
          <td class="text-end font-mono" style="font-size: 13px; color: ${isShortage ? '#dc2626' : '#166534'};">
            ${s.discrepancy} units ${isShortage ? '(SHORTAGE)' : isSurplus ? '(SURPLUS)' : '(BALANCED)'}
          </td>
          <td style="color: ${isShortage ? '#dc2626' : '#166534'}; font-size: 9.5px;">
            ${isShortage ? 'Shortage flagged for supervisor review. Never silently adjusted.' : '100% Physical inventory reconciled.'}
          </td>
        </tr>
      </tbody>
    </table>

    <div style="font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 14px; margin-bottom: 6px;">2. CASH & COLLECTIONS SETTLEMENT</div>
    <table class="items-table">
      <thead>
        <tr>
          <th class="text-start">Financial Account</th>
          <th class="text-end" style="width: 140px;">Amount (PKR)</th>
          <th class="text-start">Ledger Evidence</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Cash Invoiced & Collected on Route</td>
          <td class="text-end font-mono font-bold">${fmtPKR(s.cashCollected, { symbol: false })}</td>
          <td class="text-muted">Cash sales receipts</td>
        </tr>
        <tr>
          <td>Credit Sales (*Udhaar* added to Customer Khata)</td>
          <td class="text-end font-mono font-bold" style="color: #d97706;">${fmtPKR(s.creditSales, { symbol: false })}</td>
          <td class="text-muted">Debited to customer accounts</td>
        </tr>
        <tr>
          <td>Old Customer Dues Recovered</td>
          <td class="text-end font-mono font-bold" style="color: #16a34a;">+${fmtPKR(s.duesRecovered, { symbol: false })}</td>
          <td class="text-muted">Customer Khata payments collected</td>
        </tr>
        <tr class="grand-total" style="background: #f0fdf4; border-top-color: #059669; border-bottom-color: #059669;">
          <td>TOTAL CASH SUBMITTED AT CASHIER DESK:</td>
          <td class="text-end font-mono" style="color: #059669; font-size: 13px;">Rs ${fmtPKR(s.totalCashSubmitted, { symbol: false })}</td>
          <td style="color: #059669; font-weight: 700;">Verified Cashier Deposit</td>
        </tr>
      </tbody>
    </table>

    ${s.remarks ? `<div style="font-size: 10px; color: #475569; margin-top: 8px;"><strong>Supervisor Remarks:</strong> ${s.remarks}</div>` : ''}

    <div class="signature-box" style="margin-top: 36px;">
      <div class="sign-line">Salesman Signature</div>
      <div class="sign-line">Warehouse Storekeeper Tally</div>
      <div class="sign-line">Cashier Cash Deposit Acknowledged</div>
      <div class="sign-line">Manager Final Signoff</div>
    </div>
  </div>
</body>
</html>`
}

/**
 * 6. Warehouse Floor Pick List / Picking Slip HTML Template (#PL)
 */
export function pickListSlipHtml(pl: PickList, p: Policies): string {
  const totalQty = pl.lines.reduce((s: number, l: { qty: number }) => s + l.qty, 0)
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Picking Slip - ${pl.id}</title>
  <style>${BASE_PRINT_CSS}</style>
</head>
<body>
  <div class="doc-container">
    <table class="header-table" style="border-bottom-color: #3b82f6;">
      <tr>
        <td style="width: 60%;">
          <div class="company-title" style="color: #3b82f6;">HASEEB AUTOS · WAREHOUSE PICKING</div>
          <div style="font-size: 10px; color: #475569;">Wave Picking Slip · Optimized Rack Walk Sequence</div>
        </td>
        <td style="width: 40%; text-align: right;">
          <div class="doc-title" style="color: #3b82f6;">PICKING SLIP</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace;">${pl.id}</div>
          <div style="font-size: 9.5px; color: #64748b;">Tote / Cart: <strong>${pl.tote || 'T-01'}</strong> · Date: ${fmtDateTime(pl.ts)}</div>
        </td>
      </tr>
    </table>

    <div class="meta-box">
      <table style="width: 100%;">
        <tr>
          <td>Orders in Wave: <strong>${pl.orderIds.join(', ')}</strong></td>
          <td style="text-align: right;">Total Items to Pick: <strong>${pl.lines.length} lines (${totalQty} pcs)</strong></td>
        </tr>
      </table>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="text-center" style="width: 70px;">Rack / Bin</th>
          <th class="text-start">Part Name & Specification</th>
          <th class="text-start" style="width: 110px;">SKU Code</th>
          <th class="text-center" style="width: 85px;">Order ID</th>
          <th class="text-end" style="width: 60px;">Qty</th>
          <th class="text-center" style="width: 50px;">Check</th>
        </tr>
      </thead>
      <tbody>
        ${pl.lines.map((l) => `
          <tr>
            <td class="text-center font-mono font-bold" style="background: #eff6ff; color: #1e40af;">${l.rack || 'A1-01'}</td>
            <td class="font-bold text-start">${l.name}</td>
            <td class="font-mono text-start">${l.sku}</td>
            <td class="text-center font-mono text-muted">${l.orderId}</td>
            <td class="text-end font-mono font-bold" style="font-size: 12px;">${l.qty}</td>
            <td class="text-center"><span style="display: inline-block; width: 14px; height: 14px; border: 1px solid #94a3b8; border-radius: 2px;"></span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="signature-box" style="margin-top: 36px;">
      <div class="sign-line">Picker Signature</div>
      <div class="sign-line">QC Inspector Signoff</div>
    </div>
  </div>
</body>
</html>`
}
