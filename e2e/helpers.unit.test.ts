import { describe, expect, it } from 'vitest'
import { isAllowedRequest } from './helpers.ts'

const SERVER = 'http://localhost:4173'
const allowed = (url: string, server: string | null = SERVER) => isAllowedRequest(new URL(url), server)

describe('isAllowedRequest (what counts as loading from another site)', () => {
  it('allows the preview server only in projects that have one', () => {
    expect(allowed('http://localhost:4173/assets/index.js')).toBe(true)
    expect(allowed('http://localhost:4173/index.html', null)).toBe(false)
  })

  it('flags every other network request', () => {
    expect(allowed('https://example.com/x.js')).toBe(false)
    expect(allowed('http://localhost:5173/')).toBe(false)
    expect(allowed('https://fonts.googleapis.com/css2?family=Atkinson')).toBe(false)
    expect(allowed('wss://example.com/socket')).toBe(false)
  })

  it('ignores the file itself and in-memory URLs', () => {
    expect(allowed('file:///tmp/rust-coast.html', null)).toBe(true)
    expect(allowed('data:image/png;base64,AAAA', null)).toBe(true)
    expect(allowed('blob:http://localhost:4173/1234')).toBe(true)
  })

  it("ignores the browser's own pages, which never touch the network", () => {
    // Edge loads its downloads panel when a file is downloaded.
    expect(allowed('edge://downloads-hub/downloads-hub-app.css')).toBe(true)
    expect(allowed('chrome://downloads/')).toBe(true)
    expect(allowed('about:blank')).toBe(true)
  })
})
