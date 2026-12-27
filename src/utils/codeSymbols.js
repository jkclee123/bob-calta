import symbolData from '../data/symbols.json' with { type: 'json' };

const symbols = new Map(
  Object.values(symbolData.categories).flatMap(({ symbols }) => symbols.map((symbol) => [
    symbol.symbol,
    {
      text: symbol.symbol,
      label: symbol.description
        .replace(/^(?:必須與 If 配對使用|可選|必需) - /, '')
        .split(/ - |。/, 1)[0]
        .replace(/\s*[（(][^）)]*[）)]/g, '')
        .trim(),
      sequences: symbol.howToType.split(/\s+\/\s+/).map((sequence) =>
        (sequence.match(/\([^()]+\)|\S+/g) ?? []).map((text) => ({
          text,
          isNote: text !== '(-)' && /^\([^()]+\)$/.test(text),
        })),
      ),
    },
  ])),
);

const symbolPattern = new RegExp(
  [...symbols.keys()]
    .sort((a, b) => b.length - a.length)
    .map((symbol) => symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|'),
  'gu',
);

export function tokenizeCode(code) {
  const parts = [];
  let end = 0;
  for (const match of code.matchAll(symbolPattern)) {
    const [text] = match;
    if (match.index > end) parts.push({ text: code.slice(end, match.index) });
    parts.push({ text, symbol: symbols.get(text) });
    end = match.index + text.length;
  }
  if (end < code.length) parts.push({ text: code.slice(end) });
  return parts;
}

export const symbolOverlayInset = 8;

export function positionSymbolOverlay(rects, size, viewport) {
  const inset = symbolOverlayInset;
  const minX = viewport.left + inset;
  const minY = viewport.top + inset;
  const maxX = viewport.left + viewport.width - inset;
  const maxY = viewport.top + viewport.height - inset;
  const first = rects[0];
  const last = rects.at(-1);
  const spaceAbove = first.top - minY - inset;
  const spaceBelow = maxY - last.bottom - inset;
  const placeAbove = spaceAbove >= size.height ||
    (spaceBelow < size.height && spaceAbove > spaceBelow);
  const anchor = placeAbove ? first : last;
  const x = (anchor.left + anchor.right - size.width) / 2;
  const y = placeAbove ? anchor.top - size.height - inset : anchor.bottom + inset;

  return {
    left: Math.max(minX, Math.min(x, maxX - size.width)),
    top: Math.max(minY, Math.min(y, maxY - size.height)),
  };
}
