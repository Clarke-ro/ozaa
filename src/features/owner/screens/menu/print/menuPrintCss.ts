import type { MenuDesignPreset } from '@/lib/api/types';

export type PrintPaper = 'A4' | 'A5';

/**
 * Print CSS for the four menu designs on A4 or A5 paper. Black and white base, venue accent on
 * subtle rules and Popular notes only (design/brand.md). `break-inside: avoid` keeps a dish card
 * from splitting across pages, and `break-after: avoid` keeps headings attached to their dishes.
 */
export function menuPrintCss(paper: PrintPaper, preset: MenuDesignPreset, accent: string): string {
  const compact = paper === 'A5';
  const margin = compact ? '10mm' : '14mm';
  const bodySize = compact ? '11px' : '13px';
  const cols = preset === 'editorial' ? 1 : preset === 'showcase' && compact ? 1 : 2;
  const headingFont =
    preset === 'editorial'
      ? 'Georgia, "Times New Roman", serif'
      : 'system-ui, -apple-system, "Segoe UI", sans-serif';

  return `
@page { size: ${paper}; margin: ${margin}; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0; color: #111111; background: #FFFFFF;
  font: ${bodySize}/1.45 system-ui, -apple-system, "Segoe UI", sans-serif;
}
.head {
  display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
  padding-bottom: 12px; margin-bottom: 16px; border-bottom: 2px solid #111111;
}
.brand h1 { margin: 0; font: 700 ${compact ? '22px' : '28px'}/1.15 ${headingFont}; letter-spacing: -0.02em; }
.tagline { margin: 4px 0 0; color: #525252; font-size: ${compact ? '11px' : '13px'}; }
.qr { display: flex; align-items: center; gap: 8px; flex-shrink: 0; text-align: right; }
.qr-copy { display: flex; flex-direction: column; gap: 2px; }
.qr-label { font-weight: 700; font-size: 11px; color: #111111; }
.qr-url { font-size: 10px; color: #525252; }
.qr svg { display: block; border: 1px solid #E5E5E5; border-radius: 6px; }
section { margin-bottom: ${compact ? '14px' : '20px'}; }
h2 {
  margin: 0 0 ${compact ? '8px' : '12px'}; padding-bottom: 4px;
  font: 700 ${compact ? '15px' : '18px'}/1.2 ${headingFont};
  border-bottom: 1px solid ${accent}; break-after: avoid; page-break-after: avoid;
}
.grid { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: ${compact ? '10px' : '14px'}; }
.card, .row { break-inside: avoid; page-break-inside: avoid; }
.card {
  border: 1px solid #E5E5E5; border-radius: 12px; padding: ${compact ? '8px' : '12px'};
  display: flex; flex-direction: column; gap: 6px;
}
.plate-wrap {
  width: ${compact ? '68px' : '88px'}; height: ${compact ? '68px' : '88px'};
  margin: 0 auto 2px; display: flex; align-items: center; justify-content: center;
}
.plate-wrap.round { border-radius: 999px; overflow: hidden; background: #F5F5F5; }
.photo { width: 100%; height: 100%; object-fit: cover; display: block; }
.photo.cutout { object-fit: contain; filter: drop-shadow(0 4px 8px rgba(17, 17, 17, 0.14)); }
.feature-wrap {
  width: 100%; aspect-ratio: 4 / 3; border-radius: 8px; overflow: hidden;
  background: #F5F5F5; display: flex; align-items: center; justify-content: center;
}
.feature-wrap.cutout-bg { padding: 8px; }
.top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.name { font-weight: 700; color: #111111; }
.price { font-weight: 700; white-space: nowrap; color: #111111; }
.desc { margin: 0; color: #525252; font-size: ${compact ? '10px' : '12px'}; }
.pop { font-size: 10px; font-weight: 700; color: ${accent}; text-transform: uppercase; letter-spacing: 0.04em; }
.row {
  display: flex; align-items: center; gap: 10px; padding: ${preset === 'quick_order' ? '5px 0' : '8px 0'};
  border-bottom: 1px solid #EAEAEA;
}
.row-body { flex: 1; min-width: 0; }
.thumb {
  width: ${preset === 'quick_order' ? '34px' : '48px'}; height: ${preset === 'quick_order' ? '34px' : '48px'};
  border-radius: 8px; overflow: hidden; flex-shrink: 0; background: #F5F5F5;
  display: flex; align-items: center; justify-content: center;
}
.thumb.cutout-bg { background: transparent; }
footer {
  margin-top: 16px; padding-top: 8px; border-top: 1px solid #EAEAEA;
  text-align: center; font-size: 10px; color: #737373;
}`;
}
