// PDF report generation for the Disk Usage Analyzer.
//
// Rather than bundle a PDF library, this builds a clean, self-contained HTML
// report and hands it to the browser's print dialog, where the user chooses
// "Save as PDF". The report embeds the folder/file listing and a Rings chart
// rendered for the chosen scope.

import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

import { RingsChart } from './components/RingsChart';
import { DiskNode } from './types/baobab';
import { formatBytes, formatDate } from './scanner';
import { ExportScope, FlatRow, flattenTree } from './export';

// Keep very large scans from producing an unwieldy printout.
const MAX_REPORT_ROWS = 2000;

/** Escape text for safe inclusion in HTML. */
function esc(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** CSS properties worth carrying from the live DOM into the standalone SVG. */
const INLINE_SVG_PROPS = [
    'fill',
    'stroke',
    'stroke-width',
    'stroke-linejoin',
    'font-size',
    'font-weight',
    'font-family',
    'opacity',
];

/**
 * Copy the computed values of a few style properties onto each SVG element as
 * inline styles. The chart's arc colors are already inline, but the center
 * circle and text labels are styled via CSS custom properties that won't exist
 * in the separate print document, so we resolve them here while the element is
 * still mounted in the app.
 */
function inlineSvgStyles(svg: SVGSVGElement): void {
    const elements: Element[] = [svg, ...Array.from(svg.querySelectorAll('*'))];
    for (const el of elements) {
        const computed = window.getComputedStyle(el);
        const declarations: string[] = [];
        for (const prop of INLINE_SVG_PROPS) {
            const value = computed.getPropertyValue(prop);
            if (value)
                declarations.push(`${prop}:${value}`);
        }
        el.setAttribute('style', declarations.join(';'));
    }
}

/**
 * Render a Rings chart for `root` off-screen, inline its styles, and return the
 * serialized SVG markup. Returns an empty string if the chart can't be built.
 */
function captureRingsSvg(root: DiskNode): string {
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.style.position = 'fixed';
    container.style.left = '-100000px';
    container.style.top = '0';
    container.style.width = '480px';
    container.style.pointerEvents = 'none';
    document.body.appendChild(container);

    const reactRoot = createRoot(container);
    let markup = '';

    try {
        const noop = () => { /* interactions are irrelevant for the static report */ };
        flushSync(() => {
            reactRoot.render(
                <RingsChart
                    root={root}
                    canZoomOut={false}
                    hoveredId={null}
                    selectedId={null}
                    onHover={noop}
                    onSelect={noop}
                    onZoomIn={noop}
                    onZoomOut={noop}
                />,
            );
        });

        const svg = container.querySelector('svg.baobab-rings-svg') as SVGSVGElement | null;
        if (svg) {
            svg.setAttribute('width', '360');
            svg.setAttribute('height', '360');
            inlineSvgStyles(svg);
            markup = new XMLSerializer().serializeToString(svg);
        }
    } finally {
        reactRoot.unmount();
        container.remove();
    }

    return markup;
}

/** Render the flattened rows as indented HTML table rows. */
function renderTableRows(rows: FlatRow[]): string {
    return rows.map((row) => {
        const indent = row.depth * 16;
        const nameCell =
            `<span class="indent" style="padding-left:${indent}px">` +
            `<span class="badge ${row.type}">${row.type === 'dir' ? 'DIR' : 'FILE'}</span>` +
            `${esc(row.name)}</span>`;
        return (
            '<tr>' +
            `<td class="name">${nameCell}</td>` +
            `<td class="num">${esc(formatBytes(row.sizeBytes))}</td>` +
            `<td class="num">${row.pctOfRoot}%</td>` +
            `<td class="num">${row.items.toLocaleString()}</td>` +
            `<td class="date">${esc(formatDate(row.mtime))}</td>` +
            '</tr>'
        );
    }).join('');
}

/** Assemble the full standalone HTML document for the report. */
function buildReportHtml(root: DiskNode, scope: ExportScope, ringsSvg: string): string {
    const allRows = flattenTree(root);
    const rows = allRows.slice(0, MAX_REPORT_ROWS);
    const truncatedNote = allRows.length > rows.length
        ? `<p class="note">Listing truncated to the first ${MAX_REPORT_ROWS.toLocaleString()} ` +
          `of ${allRows.length.toLocaleString()} entries.</p>`
        : '';

    const scopeLabel = scope === 'full-scan' ? 'Full scan' : 'Current view';
    const generated = new Date().toLocaleString();

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Disk Usage Report — ${esc(root.path)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    font-family: "Red Hat Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #151515;
    margin: 24px;
    line-height: 1.4;
  }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 24px 0 8px; border-bottom: 1px solid #d2d2d2; padding-bottom: 4px; }
  .meta { color: #4d4d4d; font-size: 12px; margin-bottom: 8px; }
  .meta dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 8px 0 0; }
  .meta dt { font-weight: 600; }
  .meta dd { margin: 0; word-break: break-all; }
  .note { color: #6a6e73; font-size: 11px; font-style: italic; }
  .chart { text-align: center; margin: 12px 0; }
  table { border-collapse: collapse; width: 100%; font-size: 11px; }
  thead th {
    text-align: left; border-bottom: 2px solid #8a8d90; padding: 4px 6px;
    background: #f5f5f5;
  }
  td { padding: 3px 6px; border-bottom: 1px solid #ededed; vertical-align: top; }
  td.num, th.num, td.date, th.date { text-align: right; white-space: nowrap; }
  td.date { text-align: left; color: #6a6e73; }
  .name { word-break: break-all; }
  .indent { display: inline-block; }
  .badge {
    display: inline-block; font-size: 9px; font-weight: 700; line-height: 1;
    padding: 2px 4px; border-radius: 3px; margin-right: 6px; vertical-align: middle;
  }
  .badge.dir { background: #e7f1fa; color: #0066cc; }
  .badge.file { background: #f0f0f0; color: #6a6e73; }
  @media print {
    body { margin: 0; }
    h2 { page-break-after: avoid; }
    tr { page-break-inside: avoid; }
    thead { display: table-header-group; }
  }
</style>
</head>
<body>
  <h1>Disk Usage Report</h1>
  <div class="meta">
    <dl>
      <dt>Path</dt><dd>${esc(root.path)}</dd>
      <dt>Scope</dt><dd>${scopeLabel}</dd>
      <dt>Total size</dt><dd>${esc(formatBytes(root.size))} (${root.size.toLocaleString()} bytes)</dd>
      <dt>Items</dt><dd>${root.items.toLocaleString()}</dd>
      <dt>Generated</dt><dd>${esc(generated)}</dd>
    </dl>
    <p class="note">Sizes reflect the scanned tree, which may be truncated by scan depth and
      per-directory child limits; remaining entries are aggregated into “(other)” nodes.</p>
  </div>

  ${ringsSvg ? `<h2>Rings map</h2><div class="chart">${ringsSvg}</div>` : ''}

  <h2>Folder &amp; file listing</h2>
  ${truncatedNote}
  <table>
    <thead>
      <tr>
        <th>Name</th>
        <th class="num">Size</th>
        <th class="num">% of root</th>
        <th class="num">Items</th>
        <th class="date">Modified</th>
      </tr>
    </thead>
    <tbody>
      ${renderTableRows(rows)}
    </tbody>
  </table>
</body>
</html>`;
}

/** Load the report HTML into a window/frame and invoke the print dialog. */
function printHtml(html: string): void {
    // Preferred: a real new window the user can read and "Save as PDF" from.
    const win = window.open('', '_blank');
    if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        const triggerPrint = () => {
            win.focus();
            win.print();
        };
        // Give the new document a tick to lay out before printing.
        if (win.document.readyState === 'complete')
            window.setTimeout(triggerPrint, 150);
        else
            win.addEventListener('load', () => window.setTimeout(triggerPrint, 150));
        return;
    }

    // Fallback (popups blocked): print from a hidden same-document iframe.
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);

    const doc = frame.contentWindow?.document;
    if (!doc) {
        frame.remove();
        return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    frame.addEventListener('load', () => {
        window.setTimeout(() => {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
            window.setTimeout(() => frame.remove(), 1000);
        }, 150);
    });
}

/** Build and print a PDF-ready report for the given tree and scope. */
export function exportPdfReport(root: DiskNode, scope: ExportScope): void {
    const ringsSvg = captureRingsSvg(root);
    const html = buildReportHtml(root, scope, ringsSvg);
    printHtml(html);
}
