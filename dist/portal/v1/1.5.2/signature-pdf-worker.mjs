// PDF.js computes a file fingerprint in the worker when it opens the PDF.
// Keep the compatibility method local to this worker on older browsers.
if (typeof document === 'undefined' && !Uint8Array.prototype.toHex) {
  Object.defineProperty(Uint8Array.prototype, 'toHex', {
    configurable: true, writable: true,
    value() { return Array.from(this, byte => byte.toString(16).padStart(2, '0')).join(''); }
  });
}
export { WorkerMessageHandler } from '../../vendor/pdfjs/pdf.worker.mjs';
