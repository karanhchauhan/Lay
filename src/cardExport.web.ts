import type { View } from 'react-native';
import { cardSize, renderSampleCard, type CardOptions } from './matchCards';
export type CardExportResult = 'downloaded' | 'opened' | 'unavailable' | 'cancelled';
export async function exportCard(_view: View | null, options: CardOptions, active: () => boolean): Promise<CardExportResult> {
  if (!active()) return 'cancelled';
  const size = cardSize(options.format), svg = renderSampleCard(options);
  const source = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  let download: string | undefined;
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { img.onload = img.onerror = null; reject(new Error('Card image timed out.')); }, 10000);
      img.onload = () => { clearTimeout(timer); resolve(); };
      img.onerror = () => { clearTimeout(timer); reject(new Error('Card image unavailable.')); };
      img.src = source;
    });
    if (!active()) return 'cancelled';
    const canvas = document.createElement('canvas'); canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext('2d'); if (!ctx) return 'unavailable';
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Card export unavailable.')), 'image/png'));
    if (!active()) return 'cancelled';
    download = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = download; link.download = `lay-common-ground-sample-${options.kind}-${options.design??'orbit'}-${options.theme}-${options.format}.png`; link.click();
    return 'downloaded';
  } finally {
    URL.revokeObjectURL(source);
    if (download) { const url = download; setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}
