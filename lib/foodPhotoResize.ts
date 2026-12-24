/** Longest edge used for meal photos before they are sent for calorie estimates. */
export const FOOD_PHOTO_MAX_LONG_EDGE = 1600;
export const FOOD_PHOTO_JPEG_QUALITY = 0.7;

export function foodPhotoTargetSize(
  width: number,
  height: number,
  maxLongEdge = FOOD_PHOTO_MAX_LONG_EDGE
): { width: number; height: number } {
  if (!(width > 0) || !(height > 0) || !(maxLongEdge > 0)) {
    return { width: 1, height: 1 };
  }
  const scale = Math.min(1, maxLongEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Downscale a food photo to 1600px on the longest edge and encode JPEG 0.7.
 * Falls back to the original file bytes when canvas decoding is unavailable.
 */
export async function fileToJpegDataUrl(
  file: File,
  quality = FOOD_PHOTO_JPEG_QUALITY
): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = foodPhotoTargetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Could not read that photo."));
      reader.readAsDataURL(file);
    });
  }
}
