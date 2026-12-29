import { setZXingModuleOverrides } from 'barcode-detector'

/**
 * Serve the barcode decoder ourselves.
 *
 * Where a browser has no detector of its own — Chrome on Windows, Safari,
 * Firefox — expo-camera falls back to one compiled to WebAssembly, and by
 * default that file is fetched from a public CDN. This app makes no request to
 * a third party, so the file ships in `public/` and is loaded from there.
 * `decoder.test.js` fails if a package update leaves the copy behind.
 */
export function installOwnDecoder(): void {
  setZXingModuleOverrides({
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm')
        ? `${(process.env.EXPO_PUBLIC_BASE_URL ?? '').replace(/\/+$/, '')}/zxing_reader.wasm`
        : prefix + path,
  })
}
