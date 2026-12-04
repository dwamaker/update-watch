import type { EngineInterface } from 'claude-code'

// Dev tools installed through winget, by the id `winget upgrade` lists them under.
// Node is not here: winget files it under the LTS id and would offer the next
// major line; it is checked against its own line below instead.
export const WINGET_IDS = [
  'Git.Git',
  'Python.Python.3.13',
  'astral-sh.uv',
  'yt-dlp.yt-dlp',
  'yt-dlp.FFmpeg',
  'Gyan.FFmpeg',
  'Microsoft.PowerShell',
  'GoLang.Go',
  'EclipseAdoptium.Temurin.21.JDK',
  'EclipseAdoptium.Temurin.25.JDK',
  'Obsidian.Obsidian',
]

// A `winget upgrade` row is name, id, installed, available, source. Columns are
// space-padded and a name has spaces, so the row is found by its id; after it
// the last two words are the available version and the source, and the rest is
// the installed version (which can hold a space, as in "< 1.2").
export function wingetUpgrades(table: string, ids: readonly string[]) {
  const found: string[] = []
  for (const line of table.split(/\r\n|\r|\n/)) {
    const words = line.trim().split(/\s+/)
    const at = words.findIndex(w => ids.includes(w))
    const rest = words.slice(at + 1)
    if (at < 0 || rest.length < 3) continue
    found.push(`${words[at]} ${rest.slice(0, -2).join(' ')} → ${rest[rest.length - 2]}`)
  }
  return found
}

// The newest release on the installed major line, from nodejs.org's index (newest first).
export function nodeLatestOnLine(index: { version: string }[], installed: string) {
  const major = /^v?(\d+)\./.exec(installed)?.[1]
  return major ? index.find(r => r.version.startsWith(`v${major}.`))?.version : undefined
}

export async function checkTools($: EngineInterface, home: string) {
  const found: string[] = []
  const problems: string[] = []
  const attempt = async (what: string, work: () => Promise<void>) => {
    try {
      await work()
    } catch (err) {
      problems.push(`${what}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  const fetchJson = async (url: string, headers?: Record<string, string>) => {
    const res = await $.http.fetch(url, headers ? { headers } : undefined)
    if (!res.ok) throw new Error(`${res.status}: ${url}`)
    return JSON.parse(res.text)
  }

  await Promise.all([
    attempt('winget', async () => {
      // A machine without winget has nothing of this kind to check.
      const run = await $.process.run(['winget', 'upgrade', '--accept-source-agreements', '--disable-interactivity'], { timeoutMs: 180_000 }).catch(() => undefined)
      if (!run) return
      if (!run.stdout.trim()) throw new Error(`winget 출력 없음 (exit ${run.exitCode})`)
      found.push(...wingetUpgrades(run.stdout, WINGET_IDS))
    }),

    attempt('Node', async () => {
      const run = await $.process.run(['node', '--version'], { timeoutMs: 10_000 }).catch(() => undefined)
      const installed = run?.exitCode === 0 ? run.stdout.trim() : ''
      if (!installed) return
      const latest = nodeLatestOnLine(await fetchJson('https://nodejs.org/dist/index.json'), installed)
      if (latest && latest !== installed) found.push(`Node ${installed} → ${latest} (같은 메이저)`)
    }),

    // Ghidra: the copy REA is pointed at, else the environment's.
    attempt('Ghidra', async () => {
      const claude = (await $.fs.exists(`${home}/.claude.json`)) ? JSON.parse(await $.fs.read(`${home}/.claude.json`)) : {}
      const dir = (claude.mcpServers?.rea?.env?.GHIDRA_INSTALL_DIR ?? (await $.env.get('GHIDRA_INSTALL_DIR')) ?? '').replace(/\\/g, '/')
      const props = `${dir}/Ghidra/application.properties`
      if (!dir || !(await $.fs.exists(props))) return
      const installed = /application\.version=(\S+)/.exec(await $.fs.read(props))?.[1]
      const tag: string = (await fetchJson('https://api.github.com/repos/NationalSecurityAgency/ghidra/releases/latest', { Accept: 'application/vnd.github+json', 'User-Agent': 'update-watch' })).tag_name ?? ''
      const latest = /\d+(?:\.\d+)+/.exec(tag)?.[0]
      if (installed && latest && latest !== installed) found.push(`Ghidra ${installed} → ${latest} (JDK 요구 버전도 확인)`)
    }),
  ])

  return { found: found.sort(), problems }
}
