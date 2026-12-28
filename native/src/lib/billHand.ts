// A photo handed from Expenses or OENOD Scan to Snap a bill (like the website's window.__bpi1Snap).
export type Where = 'both' | 'books' | 'stock';
let pending: { data: string; where: Where } | null = null;
export const handBill = (data: string, where: Where) => { pending = { data, where }; };
export const takeBill = () => { const p = pending; pending = null; return p; };

import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
/** Photo file -> small JPEG data URL for OENOD AI (about the size the website sends). */
export const billData = async (uri: string) => {
  const r = await manipulateAsync(uri, [{ resize: { width: 2000 } }], { compress: 0.75, format: SaveFormat.JPEG, base64: true });
  return 'data:image/jpeg;base64,' + r.base64;
};
