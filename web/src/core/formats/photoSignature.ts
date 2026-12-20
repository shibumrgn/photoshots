const starts = (bytes: Uint8Array, value: number[]) => value.every((byte, i) => bytes[i] === byte);
const ascii = (bytes: Uint8Array, offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));

export const isPhotoSignature = (fileName: string, bytes: Uint8Array): boolean => {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const tiff = starts(bytes, [0x49, 0x49, 0x2a, 0]) || starts(bytes, [0x4d, 0x4d, 0, 0x2a]);
  const jpeg = starts(bytes, [0xff, 0xd8, 0xff]);
  const png = starts(bytes, [137, 80, 78, 71, 13, 10, 26, 10]);
  const bmff = ascii(bytes, 4, 4) === "ftyp";
  const brand = ascii(bytes, 8, 4);
  switch (extension) {
    case "jpg": case "jpeg": return jpeg;
    case "png": return png;
    case "tif": case "tiff": case "arw": case "cr2": case "dng": case "nef": case "raw": return tiff;
    case "raf": return ascii(bytes, 0, 16) === "FUJIFILMCCD-RAW ";
    case "orf": return tiff || ascii(bytes, 0, 4) === "IIRO";
    case "rw2": return tiff || starts(bytes, [0x49, 0x49, 0x55, 0]);
    case "cr3": return bmff && (brand === "crx " || brand === "cr3 ");
    default: return false;
  }
};
