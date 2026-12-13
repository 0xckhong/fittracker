export const PHOTO_PIPELINE: string;
export function sniffImageType(bytes: Uint8Array, name?: string): string;
export function extractJpegPreview(bytes: Uint8Array): Uint8Array | null;
export function tiffJpegLocation(bytes: Uint8Array): { offset: number; length: number } | null;
export function bytesToDataUrl(bytes: Uint8Array, mime?: string): string;
