import { createHash } from 'node:crypto';
import path from 'node:path';
import type { Readable } from 'node:stream';

export interface DetectedFileType {
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  extension: 'pdf' | 'jpg' | 'png';
}

const EXTENSION_TO_MIME: Record<string, DetectedFileType['mimeType']> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

/**
 * Computes the SHA-256 hexadecimal digest from an in-memory Buffer without modifying it.
 */
export function computeSha256FromBuffer(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Computes the SHA-256 hexadecimal digest from a readable stream without buffering the whole file.
 */
export async function computeSha256FromStream(stream: Readable): Promise<string> {
  const hash = createHash('sha256');
  return new Promise<string>((resolve, reject) => {
    stream.on('data', (chunk: Buffer | string) => {
      hash.update(chunk);
    });
    stream.on('end', () => {
      resolve(hash.digest('hex'));
    });
    stream.on('error', reject);
  });
}

/**
 * Detects file type strictly from binary magic bytes (never trusting client MIME headers).
 * Supported formats:
 * - PDF:  25 50 44 46 2D (`%PDF-`)
 * - JPEG: FF D8 FF
 * - PNG:  89 50 4E 47 0D 0A 1A 0A
 */
export function detectFileSignature(buffer: Buffer): DetectedFileType | null {
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', extension: 'pdf' };
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  return null;
}

/**
 * Maps a filename's extension to its expected MIME type, or returns null if unsupported.
 */
export function getExpectedMimeFromExtension(fileName: string): DetectedFileType['mimeType'] | null {
  const ext = path.extname(fileName).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

/**
 * Sanitizes an uploaded filename for safe database storage and Content-Disposition display.
 * Strips directory components, control chars, quotes, and restricts length to 255 chars.
 */
export function sanitizeDisplayFileName(originalName: string): string {
  const base = path.basename(originalName.replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[\r\n\0"<>|:*?]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'document';
  }

  if (cleaned.length <= 255) {
    return cleaned;
  }

  const ext = path.extname(cleaned);
  const stem = cleaned.slice(0, Math.max(1, 255 - ext.length));
  return `${stem}${ext}`;
}
