// Copies the self-contained build beside the hosted site as
// `dist/rust-coast-portable.html`, so the landing page's "Download the
// portable app file" link serves the real single file. Run after the PWA
// build (whose service-worker precache is already generated), so the copy is
// downloaded on demand rather than cached as part of the app shell.
import { copyFileSync } from 'node:fs'

copyFileSync('dist-single/rust-coast.html', 'dist/rust-coast-portable.html')
console.log('copy-portable: dist/rust-coast-portable.html is ready to download')
