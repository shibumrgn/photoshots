const RAW_EXTENSIONS = new Set(["arw", "cr2", "cr3", "dng", "nef", "orf", "raf", "raw", "rw2"]);

export const isRawMedia = (fileName: string) =>
  RAW_EXTENSIONS.has(fileName.split(".").pop()?.toLowerCase() ?? "");

export const getEmbeddedRawPreview = async (blob: Blob) => {
  const { default: LibRaw } = await import("libraw-wasm");
  const decoder = new LibRaw();
  try {
    await decoder.open(new Uint8Array(await blob.arrayBuffer()));
    const thumbnail = await decoder.thumbnailData();
    if (!thumbnail || thumbnail.format !== "jpeg") throw new Error("Embedded RAW preview unavailable");
    return new Blob([new Uint8Array(thumbnail.data)], { type: "image/jpeg" });
  } finally {
    decoder.dispose();
  }
};
