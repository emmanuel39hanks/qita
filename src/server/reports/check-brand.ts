import { inflateSync } from "node:zlib";
import type { Brand } from "@/contracts/reports";
import { AppError } from "../http/errors";

/** Latin and Arabic, the two scripts the report fonts can draw. */
const PRINTABLE = /^[\u0020-\u007e\u00a0-\u00ff\u0600-\u06ff\u2013\u2014\u2018\u2019\u201c\u201d]*$/;
const MAX_LOGO = { width: 1200, height: 600 };
const MAX_PICTURE = { width: 4000, height: 4000 };

type Size = { width: number; height: number };

function pngSize(b: Buffer): Size | null {
  return b.length > 24 && b.readUInt32BE(0) === 0x89504e47
    ? { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
    : null;
}

/**
 * False when the packed pixels unpack to more than the stated size could hold, or are damaged.
 * Also false for a second header: the PDF library would believe that one, and it was never checked.
 */
function pngUnpacksSafely(b: Buffer, { width, height }: Size): boolean {
  const packed: Buffer[] = [];
  for (let i = 8; i + 12 <= b.length; i += 12 + b.readUInt32BE(i)) {
    const block = b.toString("latin1", i + 4, i + 8);
    if ((block === "IHDR") !== (i === 8)) return false;
    if (block === "IDAT") packed.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
  }
  try {
    // Up to 8 bytes a pixel, and one extra byte a row. Interlaced files have up to twice the rows.
    return inflateSync(Buffer.concat(packed), { maxOutputLength: width * height * 8 + height * 2 + 64 }).length > 0;
  } catch {
    return false;
  }
}

function jpegSize(b: Buffer): Size | null {
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  // JPEG: step from block to block until the one that holds the size.
  for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
    const isSize = b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1]);
    if (isSize) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
  }
  return null;
}

/** A tiny file can claim to be a huge picture, and opening it would use all the memory. So check the claimed size first. */
function checkImage(dataUrl: string, max: Size, name: string) {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  const png = pngSize(bytes);
  const size = png ?? jpegSize(bytes);
  const unreadable = AppError.unusable(`We could not open the ${name}. Use a PNG or JPEG.`);
  if (!size || !size.width || !size.height) throw unreadable;
  if (size.width > max.width || size.height > max.height)
    throw AppError.unusable(`The ${name} is too big. Use one up to ${max.width} by ${max.height} pixels.`);
  if (png && !pngUnpacksSafely(bytes, png)) throw unreadable;
}

/** Checks everything that came from outside and will be printed. Returns the brand ready to use. */
export function checkBrand(brand: Brand, picture?: string | null): Brand {
  const ready = { ...brand, company: brand.company.trim(), preparedFor: brand.preparedFor.trim() };
  if (!PRINTABLE.test(ready.company + ready.preparedFor))
    throw AppError.unusable("The names can use Latin or Arabic letters. Remove other symbols and try again.");
  if (ready.logo) checkImage(ready.logo, MAX_LOGO, "logo");
  if (picture) checkImage(picture, MAX_PICTURE, "map picture");
  return ready;
}
