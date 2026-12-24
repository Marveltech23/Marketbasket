import { code39Bars, type InventoryItem } from '../../lib/inventory';

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const labelSvg = (sku: string) => {
  const { bars, width } = code39Bars(sku);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 0 ${width + 20} 40" preserveAspectRatio="none" shape-rendering="crispEdges">${bars
    .map((b) => `<rect x="${b.x}" y="0" width="${b.w}" height="40"/>`)
    .join('')}</svg>`;
};

/** Prints a scannable label for each item, on plain paper or a label printer. */
export const printLabels = (items: InventoryItem[], copies: number) => {
  const frame = document.createElement('iframe');
  frame.style.display = 'none';
  const labels = items.flatMap((i) =>
    Array.from({ length: copies }, () => `<div><b>${escape(i.name)}</b>${labelSvg(i.sku)}<span>${escape(i.sku)}</span></div>`));
  frame.srcdoc = `<!doctype html><title>Labels</title><style>
    @page{margin:8mm}body{margin:0;font:11px Arial,sans-serif;display:flex;flex-wrap:wrap;gap:4mm}
    div{width:58mm;height:28mm;box-sizing:border-box;padding:2mm;border:1px dashed #bbb;text-align:center;break-inside:avoid;overflow:hidden}
    b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}svg{display:block;width:100%;height:15mm;margin:1mm 0}
    </style>${labels.join('')}`;
  frame.onload = () => {
    const page = frame.contentWindow;
    if (!page) return;
    page.onafterprint = () => frame.remove();
    page.focus();
    page.print();
  };
  document.body.appendChild(frame);
};
