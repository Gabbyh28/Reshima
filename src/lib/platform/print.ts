import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

/** The app's own native print module (android/app/src/main/java/app/petek/family/PrintPlugin.java). */
const PetekPrint = registerPlugin<{ print: (options: { name: string }) => Promise<void> }>(
  'PetekPrint',
);

/**
 * Opens the system print screen. In a browser that is window.print(); Android's WebView ignores
 * it, so the app asks Android's print service directly (printer or "save as PDF").
 */
export async function printPage(name = 'רשימה'): Promise<void> {
  if (isNative()) await PetekPrint.print({ name });
  else window.print();
}
