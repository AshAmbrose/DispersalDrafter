/**
 * Client-side image compression and resizing utility for fantasy roster screenshots.
 * High-resolution phone screenshots (3MB-10MB) are automatically downscaled to 
 * max dimension 1600px and converted to high-fidelity JPEG (quality 0.88).
 * Supports standard formats (PNG, JPG, WebP) and auto-converts Apple iOS .HEIC/.HEIF files.
 */

export interface CompressionResult {
  dataUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  width: number;
  height: number;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function isHeicFile(fileOrName: File | Blob | string): boolean {
  if (typeof fileOrName === 'string') {
    return /\.heic$/i.test(fileOrName) || /\.heif$/i.test(fileOrName);
  }
  const type = (fileOrName as any).type || '';
  const name = (fileOrName as any).name || '';
  return (
    type.includes('heic') || 
    type.includes('heif') || 
    /\.heic$/i.test(name) || 
    /\.heif$/i.test(name)
  );
}

export async function convertHeicToJpeg(file: File | Blob): Promise<Blob> {
  if (typeof window === 'undefined') {
    throw new Error('HEIC conversion is only supported in client environments.');
  }

  try {
    const heic2any = (await import('heic2any')).default;
    const result = await heic2any({
      blob: file,
      toType: 'image/jpeg',
      quality: 0.9,
    });
    return Array.isArray(result) ? result[0] : result;
  } catch (err: any) {
    console.error('HEIC conversion error:', err);
    throw new Error('Could not convert Apple HEIC image. Please save/export as JPG or PNG.');
  }
}

export async function compressScreenshot(
  fileOrDataUrl: File | Blob | string,
  fileName?: string,
  maxDimension = 1600,
  quality = 0.88
): Promise<CompressionResult> {
  let targetInput = fileOrDataUrl;

  // Auto-convert Apple HEIC/HEIF files if detected
  if (typeof fileOrDataUrl !== 'string' && isHeicFile(fileOrDataUrl)) {
    try {
      targetInput = await convertHeicToJpeg(fileOrDataUrl);
    } catch (e: any) {
      throw new Error(e.message || 'HEIC format could not be processed.');
    }
  }

  return new Promise((resolve, reject) => {
    let originalSize = 0;
    let srcUrl = '';

    if (typeof targetInput === 'string') {
      srcUrl = targetInput;
      const padding = targetInput.endsWith('==') ? 2 : targetInput.endsWith('=') ? 1 : 0;
      originalSize = Math.max(0, Math.floor((targetInput.length * 3) / 4) - padding);
    } else {
      originalSize = targetInput.size;
      srcUrl = URL.createObjectURL(targetInput);
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        // Downscale while preserving aspect ratio
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to create canvas 2D context for image compression.');
        }

        // Fill with white background in case of transparent PNGs
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

        const padding = compressedDataUrl.endsWith('==') ? 2 : compressedDataUrl.endsWith('=') ? 1 : 0;
        const compressedSizeBytes = Math.max(0, Math.floor((compressedDataUrl.length * 3) / 4) - padding);

        if (typeof targetInput !== 'string') {
          URL.revokeObjectURL(srcUrl);
        }

        resolve({
          dataUrl: compressedDataUrl,
          originalSizeBytes: originalSize,
          compressedSizeBytes,
          width,
          height,
        });
      } catch (err) {
        if (typeof targetInput !== 'string') {
          URL.revokeObjectURL(srcUrl);
        }
        reject(err);
      }
    };

    img.onerror = (err) => {
      if (typeof targetInput !== 'string') {
        URL.revokeObjectURL(srcUrl);
      }
      reject(new Error(`Failed to load image for processing: ${err}`));
    };

    img.src = srcUrl;
  });
}
