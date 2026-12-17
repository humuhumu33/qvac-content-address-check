// Re-checks the claims made for tetherto/qvac#6363. See README.md.
//   node verify.mjs                                 the rules: Lean checks every theorem
//   node verify.mjs --code <qvac>/packages/inference   the code: the model's answers against the built TypeScript
//   node verify.mjs --sdk <folder with @qvac/sdk>      the published SDK: the file with one flipped bit
//   node verify.mjs --page                          the rules in your browser, served from this machine only
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bin = (name, file) => join(here, 'node_modules', name, 'bin', file)
const stop = (why) => { console.error(why); process.exit(2) }
if (!existsSync(bin('prism-code', 'prism-code.mjs'))) stop('Run "npm install" in this folder first.')
const url = (p) => pathToFileURL(resolve(p)).href
const arg = (name) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1] ?? stop(`${name} needs a folder`) }
let failed = false

const prism = (args, opts = {}) => spawnSync(process.execPath, [bin('prism-code', 'prism-code.mjs'), ...args], { cwd: join(here, 'model'), encoding: 'utf8', maxBuffer: 1 << 28, ...opts })
const report = (args) => {
  const run = prism([...args, '--json'])
  try { return JSON.parse(run.stdout) } catch { stop(`prism-code ${args[0]} gave no report:\n${run.stderr || run.stdout}`) }
}
const bare = (script, args) => {
  const run = spawnSync(process.execPath, [bin('bare', 'bare'), join(here, 'checks', script), ...args], { stdio: 'inherit' })
  if (run.status !== 0) failed = true
}

if (process.argv.includes('--page')) process.exit(prism(['run'], { stdio: 'inherit' }).status ?? 1)

const code = arg('--code'), sdk = arg('--sdk')
if (sdk) {
  const modules = join(sdk, 'node_modules')
  if (!existsSync(join(modules, '@qvac', 'inference', 'dist'))) stop(`No published SDK in ${modules}`)
  bare('flipped-file.mjs', [url(modules) + '/', url(join(modules, '@qvac', 'inference', 'dist')) + '/'])
  process.exit(failed ? 1 : 0)
}

// 1. The rules. Lean's kernel checks each theorem on this machine; nothing is sent.
const check = report(['check'])
const { theoremsDeclared: declared, theoremsProved, theoremsVerified } = check.summary ?? {}
console.log(`${theoremsProved ?? theoremsVerified ?? 0} of ${declared ?? '?'} theorems proved by Lean${check.ok ? '' : ': FAILED'}`)
if (!check.ok) { console.error(JSON.stringify(check.diagnostics, null, 1)); process.exit(1) }
if (!code) process.exit(0)

// 2. The code. The expected answers come from the model just checked, not from a stored file.
const bits = (n) => Array.from({ length: 1 << n }, (_, i) => i.toString(2).padStart(n, '0'))
const requests = [...['0', '1', '2'].flatMap((r) => bits(8).map((b) => r + b)), ...['0', '1'].flatMap((j) => ['0', '1', '2', '3'].flatMap((k) => bits(3).map((b) => 'r' + j + k + b)))]
const answers = {}
for (let i = 0; i < requests.length; i += 200) for (const a of report(['eval', ...requests.slice(i, i + 200)]).summary.answers) answers[a.request] = a.response
if (Object.keys(answers).length !== requests.length) stop('The model did not answer every request.')
mkdirSync(join(here, '.out'), { recursive: true })
const out = join(here, '.out', 'answers.json')
writeFileSync(out, JSON.stringify(answers, null, 1))

if (!existsSync(join(code, 'test', 'dist', 'src'))) stop(`Build the tests first: npm run build:test in ${code}`)
for (const script of ['cases.mjs', 'retry.mjs', 'callers.mjs']) bare(script, [url(code), url(out)])
bare('flipped-file.mjs', [url(join(code, 'node_modules')) + '/', url(join(code, 'test', 'dist', 'src')) + '/', 'refuse'])
console.log(failed ? 'Something differs: see above.' : 'Every case agrees with the model, and the flipped file is refused.')
process.exit(failed ? 1 : 0)
