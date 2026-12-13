// User icons are small images stored in R2 under icons/<userId>/<version>.<ext>.
export const MAX_ICON_BYTES = 200 * 1024;

/** Looks at the first bytes (never at the client's content type). SVG is refused on purpose. */
export function sniffImage(bytes) {
    const is = (...sig) => sig.every((b, i) => bytes[i] === b);
    if (is(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
    if (is(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
    if (is(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
        return { mime: "image/webp", ext: "webp" };
    }
    return null;
}

export const iconVersion = (key) => key.split("/").pop().split(".")[0];
