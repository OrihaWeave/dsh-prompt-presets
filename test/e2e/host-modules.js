/**
 * Test-only: load a Host package from the running DSH installation, as the same module
 * instance the Host uses. Test plugins are mounted by path, outside a profile, where bare
 * `@deepseek-ai/*` imports do not resolve.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export async function hostImport(name) {
  const require = createRequire(path.join(process.env.DSH_INSTALL_DIR, 'package.json'))
  const manifestPath = require.resolve(`${name}/package.json`)
  const entry = JSON.parse(readFileSync(manifestPath, 'utf8')).exports['.']
  const target = typeof entry === 'string' ? entry : entry.import ?? entry.default
  return await import(pathToFileURL(path.join(path.dirname(manifestPath), typeof target === 'string' ? target : target.default)).href)
}
