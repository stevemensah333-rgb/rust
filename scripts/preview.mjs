// `npm run preview`: serves dist/ on RC_PORT (default 4173), so two checkouts
// can run the Playwright suite side by side. Same behaviour as before when
// RC_PORT is unset.
import { spawn } from 'node:child_process'

const port = process.env.RC_PORT || '4173'
if (!/^\d{2,5}$/.test(port)) {
  console.error(`RC_PORT must be a port number, got "${port}".`)
  process.exit(1)
}
const child = spawn('vite', ['preview', '--port', port, '--strictPort', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
child.on('error', (err) => {
  console.error(`Could not start vite preview: ${err.message}`)
  process.exit(1)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)))
