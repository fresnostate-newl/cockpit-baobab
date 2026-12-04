// Export utilities for the Disk Usage Analyzer.
//
// This module is intentionally UI-free so every export format (CSV now, JSON
// and the PDF report later) can share the same tree traversal, file naming, and
// browser-download plumbing.

import { DiskNode } from './types/baobab';
import { formatBytes } from './scanner';

/** Which part of the scan an export covers. */
export type ExportScope = 'current-view' | 'full-scan';

/** A single scanned node flattened into a row, used by the tabular exports. */
export interface FlatRow {
    path: string;
    name: string;
    type: 'dir' | 'file';
    sizeBytes: number;
    items: number;
    /** Unix seconds, as produced by the scanner (0 when unknown). */
    mtime: number;
    /** Nesting level, 0 for the export root. */
    depth: number;
    /** Share of the export root's size, rounded to one decimal place. */
    pctOfRoot: number;
}

/**
 * Walk a scanned tree depth-first into a flat list of rows. Percentages are
 * expressed relative to `root`, so exporting a zoomed-in folder reports shares
 * of that folder rather than of the whole scan.
 */
export function flattenTree(root: DiskNode): FlatRow[] {
    const rows: FlatRow[] = [];
    const rootSize = root.size > 0 ? root.size : 1;

    const walk = (node: DiskNode, depth: number): void => {
        rows.push({
            path: node.path,
            name: node.name,
            type: node.isDir ? 'dir' : 'file',
            sizeBytes: node.size,
            items: node.items,
            mtime: node.mtime,
            depth,
            pctOfRoot: Math.round((node.size / rootSize) * 1000) / 10,
        });
        if (node.children) {
            for (const child of node.children)
                walk(child, depth + 1);
        }
    };

    walk(root, 0);
    return rows;
}

/** Quote a CSV field only when it contains characters that require it. */
function csvField(value: string): string {
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** ISO-8601 timestamp from Unix seconds, or '' when the time is unknown. */
function isoFromUnixSeconds(seconds: number): string {
    return seconds > 0 ? new Date(seconds * 1000).toISOString() : '';
}

/** Build a spreadsheet-friendly CSV document for the given tree. */
export function buildCsv(root: DiskNode): string {
    const header = [
        'Path',
        'Name',
        'Type',
        'Size (bytes)',
        'Size',
        'Items',
        'Modified',
        'Depth',
        '% of root',
    ];

    const lines = [header.join(',')];

    for (const row of flattenTree(root)) {
        lines.push([
            csvField(row.path),
            csvField(row.name),
            row.type,
            String(row.sizeBytes),
            csvField(formatBytes(row.sizeBytes)),
            String(row.items),
            isoFromUnixSeconds(row.mtime),
            String(row.depth),
            String(row.pctOfRoot),
        ].join(','));
    }

    // CRLF line endings keep spreadsheet apps (notably Excel) happy.
    return lines.join('\r\n') + '\r\n';
}

/**
 * Build a detailed JSON document: a metadata header with provenance and a
 * root summary, followed by the complete nested scan tree. The tree is
 * emitted as-is (including allocatedSize, inode-dedup sizes, and any read
 * errors), making this the lossless counterpart to the flattened CSV.
 */
export function buildJson(root: DiskNode, scope: ExportScope): string {
    const doc = {
        tool: 'cockpit-baobab',
        format: 'disk-usage-summary',
        formatVersion: 1,
        generatedAt: new Date().toISOString(),
        scope,
        root: {
            path: root.path,
            name: root.name,
            sizeBytes: root.size,
            size: formatBytes(root.size),
            items: root.items,
        },
        notes:
            'Sizes reflect the scanned tree, which may be truncated by scan ' +
            'depth and per-directory child limits; any remaining entries are ' +
            'aggregated into "(other)" nodes.',
        tree: root,
    };

    return JSON.stringify(doc, null, 2) + '\n';
}

/** Zero-padded helper for the filename timestamp. */
function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

/**
 * Build a descriptive download filename, e.g.
 * `baobab-var-log-20261202-1430.csv`.
 */
export function exportFilename(root: DiskNode, ext: string): string {
    const slug = (root.path || 'scan')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'root';

    const d = new Date();
    const stamp =
        `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
        `-${pad2(d.getHours())}${pad2(d.getMinutes())}`;

    return `baobab-${slug}-${stamp}.${ext}`;
}

/**
 * Trigger a browser download of in-memory text content. Cockpit's app iframe
 * permits downloads, so the standard temporary-anchor approach works; the
 * object URL is revoked shortly after the click to free memory.
 */
export function downloadText(filename: string, content: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    // Give the browser a moment to start the download before revoking.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Convenience wrapper: build and download a CSV for the given tree. */
export function exportCsv(root: DiskNode): void {
    downloadText(exportFilename(root, 'csv'), buildCsv(root), 'text/csv;charset=utf-8');
}

/** Convenience wrapper: build and download a detailed JSON for the given tree. */
export function exportJson(root: DiskNode, scope: ExportScope): void {
    downloadText(exportFilename(root, 'json'), buildJson(root, scope), 'application/json;charset=utf-8');
}
