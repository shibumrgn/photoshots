declare module "libraw-wasm" {
  export default class LibRaw {
    open(buffer: Uint8Array, settings?: Record<string, unknown>): Promise<void>;
    metadata(fullOutput?: boolean): Promise<Record<string, unknown>>;
    imageData(): Promise<
      | Uint8Array
      | {
          data?: Uint8Array;
          imageData?: Uint8Array;
          pixels?: Uint8Array;
          width?: number;
          height?: number;
        }
    >;
    thumbnailData(): Promise<
      | { data: Uint8Array; width: number; height: number; format: "jpeg" | "bitmap" | "unknown" }
      | undefined
    >;
    dispose(): void;
  }
}
