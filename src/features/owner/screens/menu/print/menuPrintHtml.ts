import type { MenuCategory, MenuDesignPreset, MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { isOnGuestMenu, unitPrice } from '@/lib/dishRules';
import { sortDishes, type FullMenuStyle } from '@/lib/menuStyle';
import { formatMoney } from '@/lib/money';
import { qrSvg } from '@/lib/qrSvg';
import { menuPrintCss, type PrintPaper } from './menuPrintCss';

export type { PrintPaper };

export type PrintMenuItem = {
  name: string;
  description?: string;
  price: string;
  photoUrl?: string | null;
  cutout?: boolean;
  popular?: boolean;
};

export type PrintMenuSection = {
  id: string;
  title: string;
  items: PrintMenuItem[];
};

export type PrintMenuInput = {
  venueName: string;
  tagline?: string;
  accentColor?: string | null;
  preset: MenuDesignPreset;
  paper: PrintPaper;
  showPhotos: boolean;
  /** Public menu URL for the QR code, or null to omit the QR block. */
  qrUrl?: string | null;
  sections: PrintMenuSection[];
  labels: {
    popular: string;
    scanToOrder: string;
    poweredBy: string;
  };
};

const FALLBACK_ACCENT = '#D24000';
const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Photo-led presets default to showing dish photos; text-first presets default to clean text. */
export function defaultShowPhotos(preset: MenuDesignPreset): boolean {
  return preset === 'studio_plate' || preset === 'showcase';
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

function safeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^(https?:\/\/|\/)/i.test(trimmed) ? trimmed : null;
}

/**
 * Cheapest price a guest can pay for a dish, including any required choices.
 * Mirrors guest menu pricing without importing from sibling feature internals.
 */
function dishPrintPrice(
  dish: MenuItem,
  currency: string,
  fromLabel?: (price: string) => string,
): string {
  let amount = unitPrice(dish);
  let from = false;
  for (const group of dish.modifierGroups.filter((g) => g.min > 0)) {
    const prices = group.options.map((o) => o.pricePesewas).sort((a, b) => a - b);
    amount += prices.slice(0, group.min).reduce((sum, p) => sum + p, 0);
    if (new Set(prices).size > 1) from = true;
  }
  const formatted = formatMoney(pesewas(amount), currency);
  return from && fromLabel ? fromLabel(formatted) : formatted;
}

/**
 * Builds ordered, printable sections from the venue's menu: food before drinks, hidden sections
 * and dishes left out, temporarily sold-out dishes kept (paper menus aren't reprinted for a single rush).
 */
export function buildPrintSections(
  categories: readonly MenuCategory[],
  items: readonly MenuItem[],
  itemSort: FullMenuStyle['itemSort'],
  currency: string,
  opts?: {
    fromLabel?: (price: string) => string;
    resolvePhoto?: (url: string) => string | null;
  },
): PrintMenuSection[] {
  const shown = categories.filter((c) => !c.hidden);
  const ordered = [
    ...shown.filter((c) => c.kind !== 'drinks').sort((a, b) => a.position - b.position),
    ...shown.filter((c) => c.kind === 'drinks').sort((a, b) => a.position - b.position),
  ];
  const visible = sortDishes(items.filter(isOnGuestMenu), itemSort);
  const sections: PrintMenuSection[] = [];

  for (const cat of ordered) {
    const inCat = visible.filter((d) => d.categoryId === cat.id);
    if (inCat.length === 0) continue;
    sections.push({
      id: cat.id,
      title: cat.name.en,
      items: inCat.map((d) => ({
        name: d.name.en,
        description: d.description?.en?.trim() || undefined,
        price: dishPrintPrice(d, currency, opts?.fromLabel),
        photoUrl: d.photo
          ? opts?.resolvePhoto
            ? opts.resolvePhoto(d.photo.url)
            : d.photo.url
          : null,
        cutout: Boolean(d.photo?.cutout),
        popular: d.badges.includes('popular'),
      })),
    });
  }
  return sections;
}

function renderItem(
  dish: PrintMenuItem,
  preset: MenuDesignPreset,
  showPhotos: boolean,
  popularLabel: string,
): string {
  const imgUrl = showPhotos ? safeImageUrl(dish.photoUrl) : null;
  const imgClass = dish.cutout ? 'photo cutout' : 'photo';
  const pop = dish.popular ? `<div class="pop">${escapeHtml(popularLabel)}</div>` : '';
  const desc = dish.description ? `<p class="desc">${escapeHtml(dish.description)}</p>` : '';

  if (preset === 'studio_plate') {
    const photo = imgUrl
      ? `<div class="plate-wrap${dish.cutout ? '' : ' round'}"><img class="${imgClass}" src="${escapeHtml(imgUrl)}" alt="" /></div>`
      : '';
    return `<article class="card">${photo}${pop}<div class="top"><span class="name">${escapeHtml(dish.name)}</span><span class="price">${escapeHtml(dish.price)}</span></div>${desc}</article>`;
  }

  if (preset === 'showcase') {
    const photo = imgUrl
      ? `<div class="feature-wrap${dish.cutout ? ' cutout-bg' : ''}"><img class="${imgClass}" src="${escapeHtml(imgUrl)}" alt="" /></div>`
      : '';
    return `<article class="card">${photo}${pop}<div class="top"><span class="name">${escapeHtml(dish.name)}</span><span class="price">${escapeHtml(dish.price)}</span></div>${desc}</article>`;
  }

  const thumb = imgUrl
    ? `<div class="thumb${dish.cutout ? ' cutout-bg' : ''}"><img class="${imgClass}" src="${escapeHtml(imgUrl)}" alt="" /></div>`
    : '';
  // Quick order drops descriptions so a long menu fits cleanly on fewer pages.
  const body =
    preset === 'quick_order'
      ? `<div class="row-body"><div class="top"><span class="name">${escapeHtml(dish.name)}</span><span class="price">${escapeHtml(dish.price)}</span></div>${pop}</div>`
      : `<div class="row-body"><div class="top"><span class="name">${escapeHtml(dish.name)}</span><span class="price">${escapeHtml(dish.price)}</span></div>${desc}${pop}</div>`;

  return `<article class="row">${preset === 'quick_order' ? `${thumb}${body}` : `${body}${thumb}`}</article>`;
}

/**
 * Generates a self-contained A4 or A5 printable HTML menu matching the venue's chosen design
 * preset and optional QR code. Open in a print window for Save as PDF or paper printing.
 */
export function menuPrintHtml(input: PrintMenuInput): string {
  const accent =
    input.accentColor && HEX.test(input.accentColor) ? input.accentColor : FALLBACK_ACCENT;
  const css = menuPrintCss(input.paper, input.preset, accent);
  const qrBlock = input.qrUrl
    ? `<div class="qr"><div class="qr-copy"><span class="qr-label">${escapeHtml(input.labels.scanToOrder)}</span><span class="qr-url">${escapeHtml(input.qrUrl.replace(/^https?:\/\//, ''))}</span></div>${qrSvg(input.qrUrl, input.paper === 'A5' ? 60 : 72)}</div>`
    : '';
  const tagline = input.tagline ? `<p class="tagline">${escapeHtml(input.tagline)}</p>` : '';

  const body = input.sections
    .map((sec) => {
      const cards = sec.items
        .map((d) => renderItem(d, input.preset, input.showPhotos, input.labels.popular))
        .join('');
      return `<section><h2>${escapeHtml(sec.title)}</h2><div class="grid">${cards}</div></section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(input.venueName)}</title>
<style>${css}</style>
</head>
<body data-preset="${input.preset}" data-paper="${input.paper}">
<header class="head"><div class="brand"><h1>${escapeHtml(input.venueName)}</h1>${tagline}</div>${qrBlock}</header>
<main>${body}</main>
<footer>${escapeHtml(input.labels.poweredBy)}</footer>
</body>
</html>`;
}
