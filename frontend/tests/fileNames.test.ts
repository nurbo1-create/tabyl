import { readdirSync } from 'node:fs'
import { join, parse } from 'node:path'
import { describe, expect, it } from 'vitest'

// Windows and macOS file systems ignore case, and Vite resolves imports without an
// extension, so `AuthForm.tsx` next to `authForm.ts` loads the wrong module there.
function collisions(dir: string): string[] {
  const seen = new Map<string, string>()
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      found.push(...collisions(join(dir, entry.name)))
      continue
    }
    // CSS modules are imported with their extension, so only script stems can clash.
    const key = entry.name.endsWith('.css') ? entry.name.toLowerCase() : parse(entry.name).name.toLowerCase()
    const other = seen.get(key)
    if (other) found.push(`${join(dir, other)} ↔ ${entry.name}`)
    else seen.set(key, entry.name)
  }
  return found
}

describe('source file names', () => {
  it('never differ only by letter case or extension', () => {
    expect(collisions(join(__dirname, '..', 'src'))).toEqual([])
  })
})
