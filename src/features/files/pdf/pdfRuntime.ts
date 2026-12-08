import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { appUrl } from '@/services/appUrl';

GlobalWorkerOptions.workerSrc = workerUrl;
export function loadPdf(url: string) {
  return getDocument({
    url,
    useSystemFonts: true,
    disableWorkerRendering: true,
    cMapUrl: appUrl('pdfjs-assets/cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: appUrl('pdfjs-assets/standard_fonts/'),
    wasmUrl: appUrl('pdfjs-assets/wasm/'),
  });
}
