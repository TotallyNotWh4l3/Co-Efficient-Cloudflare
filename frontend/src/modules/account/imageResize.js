// ===================================================
// ファイル名: imageResize.js
// 概要: アイコン用に画像を正方形に切り抜いて 256x256 に縮小する (サーバー上限は 200 KB)
// ===================================================

export const ICON_SIZE = 256;
export const MAX_ICON_BYTES = 200 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];

export const isAcceptedImage = (file) => ACCEPTED.includes(file?.type);

const toBlob = (canvas, type, quality) =>
    new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));

/** Resolves to a WebP (or PNG, where the browser cannot encode WebP) blob, or null if it stays too large. */
export async function resizeToIcon(file) {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);

    const canvas = document.createElement("canvas");
    canvas.width = ICON_SIZE;
    canvas.height = ICON_SIZE;
    canvas
        .getContext("2d")
        .drawImage(
            bitmap,
            (bitmap.width - side) / 2,
            (bitmap.height - side) / 2,
            side,
            side,
            0,
            0,
            ICON_SIZE,
            ICON_SIZE,
        );
    bitmap.close?.();

    for (const quality of [0.9, 0.75, 0.6]) {
        const blob = await toBlob(canvas, "image/webp", quality);

        if (blob && blob.size <= MAX_ICON_BYTES) return blob;
        // The browser fell back to PNG (no WebP encoder): quality does not apply, one try is enough.
        if (blob && blob.type !== "image/webp") return null;
    }

    return null;
}
