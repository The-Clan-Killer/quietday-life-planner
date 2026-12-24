import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfDocumentHandle = pdfjsLib.PDFDocumentProxy;

export interface OpenedPdf {
  doc: PdfDocumentHandle;
  destroy: () => Promise<void>;
}

export interface ParsedPdfMeta {
  title: string;
  author: string;
  pageCount: number;
  coverData: string;
}

export const MAX_PDF_FILE_BYTES = 50 * 1024 * 1024;

export async function assertValidPdfFile(file: File): Promise<void> {
  const looksLikePdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) {
    throw new Error('Please choose a PDF file.');
  }
  if (file.size <= 0 || file.size > MAX_PDF_FILE_BYTES) {
    throw new Error('PDF must be smaller than 50 MB.');
  }
  const headBytes = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const headText = new TextDecoder('latin1').decode(headBytes);
  if (!headText.includes('%PDF-')) {
    throw new Error('File is not a valid PDF document.');
  }
}

export function cleanPdfFileName(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export async function openPdfDocument(blob: Blob): Promise<OpenedPdf> {
  const buffer = await blob.arrayBuffer();
  const data = new Uint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({ data, enableXfa: false });
  try {
    const doc = await loadingTask.promise;
    return {
      doc,
      destroy: async () => {
        try {
          await loadingTask.destroy();
        } catch {
          // Ignore teardown errors
        }
      },
    };
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name || '';
    if (name === 'PasswordException') {
      throw new Error('This PDF is password-protected. Please unlock it first.');
    }
    throw new Error('Could not open this PDF. It may be corrupted or unsupported.');
  }
}

export async function renderPdfPageToDataUrl(
  doc: PdfDocumentHandle,
  pageNum: number,
  options: { targetWidth: number; quality?: number; mime?: 'image/jpeg' | 'image/webp' }
): Promise<string> {
  const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
  const page = await doc.getPage(safePage);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.max(0.2, Math.min(3.0, options.targetWidth / baseViewport.width));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas rendering context unavailable.');
  }

  // Paint crisp white paper backdrop behind transparent PDF pages
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const mime = options.mime || 'image/jpeg';
  const quality = options.quality ?? 0.86;
  const dataUrl = canvas.toDataURL(mime, quality);
  page.cleanup();
  return dataUrl;
}

export async function parsePdfMetadataAndCover(file: File): Promise<ParsedPdfMeta> {
  await assertValidPdfFile(file);
  const opened = await openPdfDocument(file);
  try {
    let title = '';
    let author = '';
    try {
      const meta = await opened.doc.getMetadata();
      const info = (meta?.info || {}) as Record<string, unknown>;
      if (typeof info.Title === 'string' && info.Title.trim()) {
        title = info.Title.trim().slice(0, 160);
      }
      if (typeof info.Author === 'string' && info.Author.trim()) {
        author = info.Author.trim().slice(0, 120);
      }
    } catch {
      // Fall back to filename if metadata block is missing
    }

    if (!title) {
      title = cleanPdfFileName(file.name) || 'Untitled PDF';
    }

    const coverData = await renderPdfPageToDataUrl(opened.doc, 1, {
      targetWidth: 420,
      quality: 0.78,
      mime: 'image/jpeg',
    });

    return {
      title,
      author,
      pageCount: opened.doc.numPages,
      coverData,
    };
  } finally {
    await opened.destroy();
  }
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
