/**
 * Client-side image compression and resizing helper so uploaded photos
 * fit comfortably inside localStorage without exceeding quota.
 */
export interface CompressImageOptions {
  maxDimension: number;
  quality?: number;
  squareCrop?: boolean;
}

export function processUploadedImageFile(
  file: File,
  options: CompressImageOptions
): Promise<string> {
  const { maxDimension, quality = 0.82, squareCrop = false } = options;

  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('გთხოვთ აირჩიოთ სურათის ფაილი (JPG, PNG, WebP)'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));

    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('სურათის დამუშავება ვერ მოხერხდა'));

      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width;
          const srcH = img.naturalHeight || img.height;
          if (!srcW || !srcH) {
            resolve(rawDataUrl);
            return;
          }

          let sx = 0;
          let sy = 0;
          let sw = srcW;
          let sh = srcH;
          let targetW = srcW;
          let targetH = srcH;

          if (squareCrop) {
            const minSide = Math.min(srcW, srcH);
            sx = Math.floor((srcW - minSide) / 2);
            sy = srcH > srcW ? Math.floor((srcH - minSide) * 0.14) : Math.floor((srcH - minSide) / 2);
            sw = minSide;
            sh = minSide;
            const side = Math.min(maxDimension, minSide);
            targetW = side;
            targetH = side;
          } else {
            const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
            targetW = Math.max(1, Math.round(srcW * scale));
            targetH = Math.max(1, Math.round(srcH * scale));
          }

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }

          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

          // Preserve alpha transparency for PNG files; otherwise use WebP/JPEG for compact storage
          if (file.type === 'image/png') {
            resolve(canvas.toDataURL('image/png'));
            return;
          }
          let output = canvas.toDataURL('image/webp', quality);
          if (!output.startsWith('data:image/webp')) {
            output = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(output);
        } catch {
          resolve(rawDataUrl);
        }
      };

      img.src = rawDataUrl;
    };

    reader.readAsDataURL(file);
  });
}
