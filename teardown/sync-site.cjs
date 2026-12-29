const fs = require('node:fs')
const path = require('node:path')

const here = fs.realpathSync(__dirname)
const checkout = path.basename(here) === 'teardown'
const repo = checkout ? path.dirname(here) : path.join(here, 'github-project')

// Validate the full copy plan before writing. Reject links, including Windows
// directory junctions, so that unrelated files cannot be read or overwritten.
function checked(root, name, output = false) {
  if (path.isAbsolute(name) || name.split(/[\\/]/).includes('..')) throw Error('Unsafe path ' + name)
  let file = root
  for (const part of name.split('/')) {
    file = path.join(file, part)
    const stat = fs.lstatSync(file, { throwIfNoEntry: false })
    if (stat?.isSymbolicLink()) throw Error('Refusing link ' + file)
  }
  const stat = fs.statSync(file, { throwIfNoEntry: false })
  if (stat ? !stat.isFile() : !output) throw Error('Expected regular file ' + file)
  return file
}
if (fs.lstatSync(repo).isSymbolicLink()) throw Error('Refusing linked repository')
checked(repo, 'vite.config.ts')
checked(repo, 'package.json')
checked(repo, 'index.html')

const plan = []
function copy(source, target) {
  plan.push([checked(here, source), checked(repo, target, true)])
}
function publish(name) {
  copy('check/site/' + name, name)
}
for (const [dir, count] of [['pics', 24], ['thumbs', 24], ['covers', 3]]) {
  for (let i = 1; i <= count; i++) {
    publish('public/assets/teardown/' + dir + '/' + String(i).padStart(2, '0') + '.webp')
  }
}
publish('public/assets/teardown/model.82cf.deflate')
publish('public/assets/teardown/share.jpg')
publish('public/favicon.svg')
publish('public/favicon.ico')
copy('check/site/public/favicon.ico', 'favicon.ico')
publish('public/teardown/app.js')
copy('dist/index.html', 'index-1.html')
publish('index.html')

if (!checkout) {
  // Include only source dependencies of the viewer, mesh packer and GLB exporter.
  // Never mirror the workspace, raw reference material or generated check files.
  const sources = new Set(['index.html', 'style.css', 'app.js', 'webmesh.mjs', 'export.mjs', 'shell.py',
    'favicon.svg', 'favicon.ico', 'share.jpg'])
  for (const file of ['extras.css', 'gallery.css', 'field.css']) {
    if (fs.existsSync(path.join(here, 'src', file))) sources.add(file)
  }
  for (const file of sources) {
    copy('src/' + file, 'teardown/src/' + file)
    if (!file.endsWith('.js') && !file.endsWith('.mjs')) continue
    const text = fs.readFileSync(checked(here, 'src/' + file), 'utf8')
    for (const match of text.matchAll(/\b(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g)) {
      if (!/^\.\/[\w-]+\.(?:m?js|json)$/.test(match[1])) throw Error('Review local import ' + match[1])
      sources.add(match[1].slice(2))
    }
  }
  for (const file of ['build.cjs', 'sync-site.cjs', 'package.json', 'package-lock.json']) copy(file, 'teardown/' + file)
  const tests = ['smoke.cjs', 'interface-test.mjs', 'pad-test.mjs', 'trigger-fit.mjs',
    'assembly-test.mjs', 'mesh-contacts.mjs', 'bumper-motion.mjs', 'clearance-test.mjs', 'decode-test.mjs']
  for (const file of ['screw-test.mjs', 'stick-test.mjs', 'gallery-test.mjs']) {
    if (fs.existsSync(path.join(here, 'check', file))) tests.push(file)
  }
  for (const file of tests) copy('check/' + file, 'teardown/check/' + file)
  copy('check/repo-readme.md', 'teardown/README.md')
  const ignore = ['/node_modules/', '/ref/', '/dist/', '/public-site/', '/check/*', ...tests.map(file => '!/check/' + file)]
  plan.push([Buffer.from(ignore.join('\n') + '\n'), checked(repo, 'teardown/.gitignore', true)])
}

let updated = 0
for (const [source, target] of plan) {
  const bytes = Buffer.isBuffer(source) ? source : fs.readFileSync(source)
  if (fs.existsSync(target) && bytes.equals(fs.readFileSync(target))) continue
  fs.mkdirSync(path.dirname(target), { recursive: true })
  // Build caches may use hardlinks. Replace only this directory entry,
  // without modifying other copies or exposing a partially written asset.
  const tmp = target+'.'+require('node:crypto').randomUUID()+'.tmp'
  fs.writeFileSync(tmp, bytes, {flag:'wx'})
  try { fs.renameSync(tmp, target) }
  catch (error) { fs.unlinkSync(tmp); throw error }
  updated++
}
console.log('Synced', updated, 'changed files of', plan.length, 'to', repo)
