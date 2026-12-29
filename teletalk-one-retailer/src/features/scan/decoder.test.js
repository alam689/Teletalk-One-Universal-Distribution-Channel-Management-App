import { readFileSync } from 'node:fs'

// The copy in `public/` is what the browser loads. After an update of
// barcode-detector, copy the new file over it.
it('ships the decoder that matches the installed package', () => {
  const installed = readFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')
  expect(readFileSync('public/zxing_reader.wasm').equals(installed)).toBe(true)
})
