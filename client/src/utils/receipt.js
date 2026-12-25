import { formatINR } from './pricing.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getOrderFiles(order) {
  if (Array.isArray(order.files) && order.files.length > 0) {
    return order.files;
  }
  if (order.fileName && (order.pageCount > 0 || order.totalPages > 0)) {
    return [
      {
        fileName: order.fileName,
        pageCount: order.totalPages || order.pageCount,
      },
    ];
  }
  return [];
}

function buildReceiptHtml(order, { autoPrint = false } = {}) {
  const files = getOrderFiles(order);
  const totalPages = order.totalPages || order.pageCount || 0;
  const manuals = Array.isArray(order.labManuals) ? order.labManuals : [];
  const created = order.createdAt
    ? new Date(order.createdAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

  const filesRows = files
    .map(
      (f) =>
        `<tr><td>${escapeHtml(f.fileName)}</td><td style="text-align:right">${f.pageCount} pg</td></tr>`
    )
    .join('');

  const manualRows = manuals
    .map(
      (m) =>
        `<tr><td>${escapeHtml(m.subjectCode)} · ${escapeHtml(m.title)} (×${m.quantity})</td><td style="text-align:right">${escapeHtml(
          formatINR(m.price * m.quantity)
        )}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>InkFlow Ticket ${escapeHtml(order.tokenNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      margin: 0;
      padding: 16px;
      color: #0f172a;
      background: #fff;
    }
    .ticket {
      max-width: 320px;
      margin: 0 auto;
      border: 1px dashed #94a3b8;
      padding: 14px;
    }
    .center { text-align: center; }
    .token {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: 1px;
      margin: 6px 0;
    }
    .hr { border-top: 1px dashed #cbd5e1; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    td { padding: 3px 0; vertical-align: top; }
    .total { font-size: 16px; font-weight: 800; }
    .muted { color: #475569; font-size: 11px; }
    @media print {
      body { padding: 0; }
      .ticket { border: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="center">
      <div style="font-weight:700;font-size:13px;">INKFLOW PRINT STUDIO</div>
      <div class="token">${escapeHtml(order.tokenNumber)}</div>
      <div class="muted">${escapeHtml(created)}</div>
    </div>
    <div class="hr"></div>
    <table>
      <tr><td>Student:</td><td style="text-align:right;font-weight:700;">${escapeHtml(order.studentName)}</td></tr>
      <tr><td>Roll No:</td><td style="text-align:right;font-weight:700;">${escapeHtml(order.rollNumber)}</td></tr>
      <tr><td>Status:</td><td style="text-align:right;">${escapeHtml(order.status)}</td></tr>
    </table>
    ${
      files.length > 0
        ? `<div class="hr"></div>
           <div class="muted" style="margin-bottom:4px;">PRINT (${escapeHtml(order.printType)} · ${escapeHtml(order.sided)} · ${totalPages}pg × ${order.copies}${order.spiralBinding ? ' · Spiral' : ''})</div>
           <table>${filesRows}</table>`
        : ''
    }
    ${
      manuals.length > 0
        ? `<div class="hr"></div>
           <div class="muted" style="margin-bottom:4px;">LAB MANUALS</div>
           <table>${manualRows}</table>`
        : ''
    }
    <div class="hr"></div>
    <table>
      <tr class="total"><td>TOTAL</td><td style="text-align:right;">${escapeHtml(formatINR(order.totalPrice))}</td></tr>
    </table>
  </div>
  ${autoPrint ? '<script>window.onload=function(){window.print();}</script>' : ''}
</body>
</html>`;
}

export function printJobTicketWindow(order) {
  const win = window.open('', '_blank', 'width=420,height=640');
  if (!win) return;
  win.document.open();
  win.document.write(buildReceiptHtml(order, { autoPrint: true }));
  win.document.close();
}

export function downloadTokenSlip(order) {
  const html = buildReceiptHtml(order, { autoPrint: false });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeToken = String(order.tokenNumber || 'token').replace(/[^a-zA-Z0-9_-]/g, '');
  a.href = url;
  a.download = `InkFlow-${safeToken}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
