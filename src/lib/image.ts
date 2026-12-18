const MAX_SIDE = 680;
const QUALITY_START = 0.82;
const MAX_CHARS = 1_400_000;

/**
 * Reads an image picked by the user, downscales it and returns a compact JPEG data URL
 * that is small enough to live inside the SQLite database.
 */
export async function fileToPoster(file: File): Promise<string> {
  const looksLikeImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name);
  if (!looksLikeImage) throw new Error('فقط فایل عکس (JPG، PNG یا WebP) قابل استفاده‌ست.');
  if (file.size > 25 * 1024 * 1024) throw new Error('حجم عکس خیلی زیاده؛ یه عکس زیر ۲۵ مگابایت انتخاب کن.');

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('این عکس باز نشد؛ یه عکس دیگه امتحان کن.'));
      el.src = url;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) throw new Error('این عکس باز نشد؛ یه عکس دیگه امتحان کن.');

    const scale = Math.min(1, MAX_SIDE / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('مرورگر نتونست عکس رو پردازش کنه.');
    ctx.fillStyle = '#16120e';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    let quality = QUALITY_START;
    let out = canvas.toDataURL('image/jpeg', quality);
    while (out.length > MAX_CHARS && quality > 0.45) {
      quality -= 0.12;
      out = canvas.toDataURL('image/jpeg', quality);
    }
    if (out.length > MAX_CHARS) throw new Error('حجم عکس بعد از فشرده‌سازی هم زیاده؛ یه عکس کوچیک‌تر انتخاب کن.');
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
