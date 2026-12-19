import type { View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { cardSize, type CardOptions } from './matchCards';
export type CardExportResult = 'downloaded' | 'opened' | 'unavailable' | 'cancelled';
export async function exportCard(view: View | null, options: CardOptions, active: () => boolean): Promise<CardExportResult> {
  if (!view || !active()) return 'cancelled';
  if (!await Sharing.isAvailableAsync()) return 'unavailable';
  if (!active()) return 'cancelled';
  // captureRef width/height are OUTPUT PIXELS, not React Native layout points.
  // Dividing by display density produced 360×640 story cards on 3× phones.
  const size = cardSize(options.format);
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', width: size.width, height: size.height });
  try {
    if (!active()) return 'cancelled';
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share a Lay sample card' });
    return 'opened'; // The system does not tell us that someone actually posted it.
  } finally { releaseCapture(uri); }
}
