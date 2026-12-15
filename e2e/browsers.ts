// Works out which browsers can run the e2e suite on this machine.
// Chromium always runs. Firefox runs if Playwright's Firefox actually starts
// (it doesn't on macOS 27 yet). Edge runs if it's installed. Anything skipped
// is printed, so a skip is never silent.
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { firefox } from '@playwright/test'

export type BrowserName = 'chromium' | 'firefox' | 'msedge'

const EDGE_PATHS: Partial<Record<NodeJS.Platform, string[]>> = {
  darwin: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  win32: [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ],
  linux: ['/opt/microsoft/msedge/msedge', '/usr/bin/microsoft-edge'],
}

function edgeProblem(): string | null {
  const paths = EDGE_PATHS[process.platform] ?? []
  return paths.some((p) => existsSync(p)) ? null : 'Microsoft Edge is not installed'
}

/** Starts Firefox once and asks it for a screenshot: the cheapest proof it really runs. */
function firefoxProblem(): string | null {
  let exe: string
  try {
    exe = firefox.executablePath()
  } catch {
    return "Playwright's Firefox is not installed (run: npx playwright install firefox)"
  }
  if (!existsSync(exe)) return "Playwright's Firefox is not installed (run: npx playwright install firefox)"
  const dir = mkdtempSync(join(tmpdir(), 'rc-ff-probe-'))
  try {
    const shot = join(dir, 'probe.png')
    const run = spawnSync(exe, ['-headless', '-no-remote', '-profile', dir, '-screenshot', shot, 'about:blank'], {
      timeout: 30_000,
      encoding: 'utf8',
    })
    if (existsSync(shot)) return null
    const reason = `${run.stderr ?? ''}${run.stdout ?? ''}`.trim().split('\n').pop() || `exit ${run.status}`
    return `Playwright's Firefox won't start here (${reason})`
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** The result is cached in the environment, so worker processes don't probe again. */
export function availableBrowsers(): BrowserName[] {
  const cached = process.env.RC_E2E_BROWSERS
  if (cached !== undefined) return cached.split(',').filter(Boolean) as BrowserName[]

  const found: BrowserName[] = ['chromium']
  const problems: [BrowserName, string | null][] = [
    ['firefox', firefoxProblem()],
    ['msedge', edgeProblem()],
  ]
  for (const [name, problem] of problems) {
    if (problem === null) found.push(name)
    else console.warn(`[e2e] Skipping ${name}: ${problem}.`)
  }
  process.env.RC_E2E_BROWSERS = found.join(',')
  return found
}
