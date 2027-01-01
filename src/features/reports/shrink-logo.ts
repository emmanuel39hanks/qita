import { MAX_LOGO_CHARS } from "@/contracts/reports";

const MAX = { width: 600, height: 200 };

/** Turns any picture the browser can open into a small PNG. Drawing it again also drops anything hidden in the file. */
export async function shrinkLogo(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX.width / picture.width, MAX.height / picture.height);
  const canvas = Object.assign(document.createElement("canvas"), {
    width: Math.max(1, Math.round(picture.width * scale)),
    height: Math.max(1, Math.round(picture.height * scale)),
  });
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const logo = canvas.toDataURL("image/png");
  // Photos make large PNGs. A JPEG is smaller, and a photo has no see-through parts to lose.
  return logo.length <= MAX_LOGO_CHARS ? logo : canvas.toDataURL("image/jpeg", 0.85);
}
