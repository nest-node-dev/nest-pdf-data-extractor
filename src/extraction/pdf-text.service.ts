import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import * as path from 'path';
import { PageText, TextItem } from './extraction.types';

interface PdfJsTextItem {
  str?: string;
  transform: number[];
  width: number;
  height: number;
}

interface PdfJsModule {
  getDocument(params: Record<string, unknown>): {
    promise: Promise<{
      numPages: number;
      getPage(n: number): Promise<{
        getViewport(params: { scale: number }): {
          width: number;
          height: number;
          transform: number[];
        };
        getTextContent(): Promise<{ items: PdfJsTextItem[] }>;
      }>;
      destroy(): Promise<void>;
    }>;
  };
  Util: { transform(a: number[], b: number[]): number[] };
}

let cached: PdfJsModule | undefined;

/**
 * The legacy build is plain CommonJS and runs on Node without canvas or any
 * system tools. It is loaded lazily so the app boots fast and tests that do
 * not touch PDFs stay light.
 */
function loadPdfJs(): PdfJsModule {
  if (!cached) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('pdfjs-dist/legacy/build/pdf.js') as PdfJsModule;
  }
  return cached;
}

function standardFontDataUrl(): string | undefined {
  try {
    const root = path.dirname(require.resolve('pdfjs-dist/package.json'));
    return path.join(root, 'standard_fonts') + path.sep;
  } catch {
    return undefined;
  }
}

@Injectable()
export class PdfTextService {
  /**
   * Returns every text run of every page with its position converted to a
   * top-left origin in points, so templates can use screen-style coordinates.
   */
  async extract(data: Buffer): Promise<PageText[]> {
    const pdfjs = loadPdfJs();
    const task = pdfjs.getDocument({
      data: new Uint8Array(data),
      // arbitrary code execution hardening for untrusted uploads
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      standardFontDataUrl: standardFontDataUrl(),
      verbosity: 0,
    });

    let doc: Awaited<typeof task.promise>;
    try {
      doc = await task.promise;
    } catch (err) {
      throw new UnprocessableEntityException(
        `Could not read PDF: ${(err as Error).message}`,
      );
    }

    try {
      const pages: PageText[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();

        const items: TextItem[] = [];
        for (const item of content.items) {
          if (typeof item.str !== 'string' || item.str.trim() === '') continue;
          // viewport transform flips the y axis and accounts for page rotation
          const t = pdfjs.Util.transform(viewport.transform, item.transform);
          items.push({
            str: item.str,
            x: t[4],
            y: t[5] - item.height, // t[5] is the baseline
            width: item.width,
            height: item.height,
          });
        }
        pages.push({ page: n, width: viewport.width, height: viewport.height, items });
      }
      return pages;
    } finally {
      await doc.destroy();
    }
  }
}
