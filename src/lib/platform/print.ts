/** Opens the system print dialog (on Android, the WebView's print support comes in stage 8). */
export function printPage(): void {
  window.print();
}
