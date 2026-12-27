/**
 * Host half of dsh-git-workbench.
 *
 * Everything local runs the installed `git` with an argument array (never a
 * shell). GitHub's REST API is an optional, timeout-bounded enhancement: a
 * network failure can never disable local source control or .github parsing.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PREFIX = '/rq-feng-git-workbench'
const MAX_BODY = 256 * 1024
const MAX_TEXT_FILE = 768 * 1024
const MAX_DIFF_LINES = 12000
const GIT_TIMEOUT = 20000
const REMOTE_TIMEOUT = 8000
const CONFLICTS = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'])
const remoteCache = new Map()

export const inject = ['webServer']

export function apply(ctx) {
  try {
    setup(ctx)
  } catch (error) {
    try { console.error('[rq-feng-git-workbench] activation failed:', error) } catch { /* no console */ }
  }
}

function setup(ctx) {
  const webServer = ctx.webServer
  const planned = []
  planned.push(webServer.register({
    kind: 'exact',
    path: `${PREFIX}/api`,
    handler: (req, res) => api(req, res).catch(error => json(res, 200, { ok: false, error: String(error?.message || error) })),
  }))
  ctx.on('dispose', () => {
    for (const dispose of planned.splice(0)) {
      try { dispose() } catch { /* ignore */ }
    }
    remoteCache.clear()
  })
}

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

async function readBody(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  if (!size) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    throw new Error('请求不是有效的 JSON')
  }
}

async function api(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: '仅支持 POST' })
  const type = String(req.headers['content-type'] || '')
  if (!type.toLowerCase().includes('application/json')) return json(res, 415, { ok: false, error: '需要 application/json' })
  let body
  try { body = await readBody(req) } catch (error) { return json(res, 400, { ok: false, error: String(error.message) }) }
  try {
    const result = await dispatch(body)
    return json(res, 200, result)
  } catch (error) {
    return json(res, 200, { ok: false, error: String(error?.message || error) })
  }
}

async function dispatch(body) {
  const action = String(body.action || 'state')
  if (action === 'remote') return remoteState(body)
  const repo = await openRepo(body.cwd)
  if (!repo.ok) return repo
  const { root, cwd } = repo
  switch (action) {
    case 'state': return buildState(root, cwd)
    case 'diff': return diffText(root, body)
    case 'stage': return stagePaths(root, body.paths)
    case 'unstage': return unstagePaths(root, body.paths)
    case 'discard': return discardPaths(root, body.paths)
    case 'commit': return commitChanges(root, body)
    case 'commitAndPush': return commitAndPush(root, body)
    case 'identity': return identityStatus(root)
    case 'push': return pushBranch(root)
    case 'pull': return pullBranch(root)
    case 'publishBranch': return publishBranch(root, body.remote)
    case 'sync': return syncBranch(root, body)
    case 'fetch': return fetchRemotes(root)
    case 'switchBranch': return switchBranch(root, body.name)
    case 'createBranch': return createBranch(root, body.name)
    case 'commitDetail': return commitDetail(root, body.commit)
    default: return { ok: false, error: `不支持的操作：${action}` }
  }
}

/* ------------------------------------------------------------------ git */

function runGit(cwd, args, options = {}) {
  return new Promise((resolve) => {
    const maxBytes = options.maxBytes || 4 * 1024 * 1024
    const timeoutMs = options.timeoutMs || GIT_TIMEOUT
    let child
    try {
      child = spawn('git', args, {
        cwd,
        windowsHide: true,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          GIT_PAGER: 'cat',
          GIT_OPTIONAL_LOCKS: '0',
          LC_ALL: 'C',
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    } catch (error) {
      resolve({ code: -1, stdout: Buffer.alloc(0), stderr: String(error?.message || error), truncated: false })
      return
    }
    const out = []
    const err = []
    let outLen = 0
    let errLen = 0
    let truncated = false
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(result)
    }
    const timer = setTimeout(() => {
      try { child.kill() } catch { /* ignore */ }
      finish({ code: -1, stdout: Buffer.concat(out), stderr: 'Git 命令执行超时', truncated })
    }, timeoutMs)
    child.on('error', (error) => finish({ code: -1, stdout: Buffer.alloc(0), stderr: String(error?.message || error), truncated: false }))
    child.stdout.on('data', (chunk) => {
      const room = maxBytes - outLen
      if (room <= 0) { truncated = true; return }
      if (chunk.length > room) { out.push(chunk.subarray(0, room)); outLen += room; truncated = true } else { out.push(chunk); outLen += chunk.length }
    })
    child.stderr.on('data', (chunk) => {
      if (errLen < 64 * 1024) { err.push(chunk); errLen += chunk.length }
    })
    child.on('close', (code) => finish({ code: code ?? -1, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString('utf8'), truncated }))
    if (options.input !== undefined) {
      child.stdin.on('error', () => {})
      child.stdin.end(options.input)
    } else {
      child.stdin.end()
    }
  })
}

const text = (r) => r.stdout.toString('utf8')
const failMessage = (r, fallback) => (r.stderr || '').trim() || fallback

async function openRepo(input) {
  if (typeof input !== 'string' || !input.trim()) return { ok: false, code: 'NO_CWD', error: '没有可用的工作区目录' }
  let cwd = path.resolve(input)
  let stat
  try { stat = await fs.stat(cwd) } catch { return { ok: false, code: 'NO_CWD', error: `工作区目录不存在：${cwd}` } }
  if (!stat.isDirectory()) return { ok: false, code: 'NO_CWD', error: `工作区不是目录：${cwd}` }
  try { cwd = await fs.realpath(cwd) } catch { /* keep resolved */ }
  const probe = await runGit(cwd, ['rev-parse', '--show-toplevel'])
  if (probe.code !== 0) return { ok: false, code: 'NOT_REPO', error: '当前工作区不在 Git 仓库中', detail: failMessage(probe, 'git rev-parse failed') }
  let root = text(probe).trim()
  if (path.sep === '\\' && /^\/[A-Za-z]:\//.test(root)) root = root.slice(1)
  try { root = await fs.realpath(root) } catch { /* keep */ }
  return { ok: true, root, cwd }
}

function safeRel(value) {
  if (typeof value !== 'string' || !value || value.includes('\0') || value.length > 4096) return null
  if (value.startsWith('/') || value.startsWith('\\') || /^[A-Za-z]:/.test(value)) return null
  const pieces = value.replace(/\\/g, '/').split('/')
  if (pieces.some(piece => piece === '..' || piece === '')) return null
  return pieces.join('/')
}

function pathList(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 5000) return null
  const out = []
  for (const item of value) {
    const safe = safeRel(item)
    if (!safe) return null
    out.push(safe)
  }
  return [...new Set(out)]
}

function validBranch(value) {
  if (typeof value !== 'string') return null
  const name = value.trim()
  if (!name || name.length > 200 || name.startsWith('-') || /[\x00-\x20~^:?*[\\]/.test(name)) return null
  return name
}

async function validCommit(root, value) {
  if (typeof value !== 'string' || !/^[0-9a-fA-F]{4,64}$/.test(value)) return null
  const r = await runGit(root, ['rev-parse', '--verify', `${value}^{commit}`])
  return r.code === 0 ? text(r).trim() : null
}

/* ---------------------------------------------------------------- state */

const LABELS = { M: '已修改', A: '已添加', D: '已删除', R: '已重命名', C: '已复制', U: '冲突/未合并', T: '类型变更', '?': '未跟踪' }
const entry = (code, filePath, origPath) => ({
  path: filePath,
  origPath: origPath || undefined,
  code,
  label: LABELS[code] || code,
})

async function readStatus(root) {
  const r = await runGit(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { maxBytes: 8 * 1024 * 1024 })
  if (r.code !== 0) throw new Error(failMessage(r, 'git status failed'))
  const tokens = text(r).split('\0')
  const staged = []
  const unstaged = []
  const untracked = []
  const conflicted = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.length < 4) continue
    const x = token[0]
    const y = token[1]
    const filePath = token.slice(3)
    if (!safeRel(filePath)) continue
    let origPath
    if ((x === 'R' || x === 'C' || y === 'R' || y === 'C') && tokens[i + 1]) {
      const candidate = tokens[++i]
      if (safeRel(candidate)) origPath = candidate
    }
    if (x === '?' && y === '?') { untracked.push(entry('?', filePath)); continue }
    if (CONFLICTS.has(x + y)) { conflicted.push(entry('U', filePath)); continue }
    if (x !== ' ') staged.push(entry(x, filePath, origPath))
    if (y !== ' ') unstaged.push(entry(y, filePath, origPath))
  }
  return { staged, unstaged, untracked, conflicted, truncated: r.truncated }
}

async function readBranch(root) {
  const head = await runGit(root, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  let name = ''
  let detached = false
  if (head.code === 0) name = text(head).trim()
  else {
    detached = true
    const short = await runGit(root, ['rev-parse', '--short', 'HEAD'])
    name = short.code === 0 ? `HEAD ${text(short).trim()}` : '（尚无提交）'
  }
  let upstream = ''
  let ahead = 0
  let behind = 0
  if (!detached) {
    const up = await runGit(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
    if (up.code === 0) {
      upstream = text(up).trim()
      const count = await runGit(root, ['rev-list', '--left-right', '--count', 'HEAD...@{u}'])
      if (count.code === 0) {
        const parts = text(count).trim().split(/\s+/)
        ahead = Number(parts[0]) || 0
        behind = Number(parts[1]) || 0
      }
    }
  }
  const symbolic = await runGit(root, ['symbolic-ref', '--quiet', 'HEAD'])
  const hasHead = !detached && symbolic.code === 0 ? await runGit(root, ['rev-parse', '--verify', '--quiet', 'HEAD']) : null
  return { name, detached, unborn: !detached && Boolean(hasHead && hasHead.code !== 0), upstream, ahead, behind }
}

async function readCommits(root) {
  const r = await runGit(root, ['log', '-n', '60', '--date=short', '--format=%H%x1f%h%x1f%an%x1f%ae%x1f%ad%x1f%P%x1f%D%x1f%s'])
  if (r.code !== 0) return []
  return text(r).split('\n').filter(Boolean).map((line) => {
    const p = line.split('\x1f')
    return { hash: p[0], short: p[1], author: p[2], email: p[3], date: p[4], parents: p[5] ? p[5].split(' ') : [], refs: p[6] || '', subject: p.slice(7).join('\x1f') }
  })
}

async function readBranches(root) {
  const r = await runGit(root, ['for-each-ref', 'refs/heads', '--format=%(HEAD)\t%(refname:short)\t%(upstream:short)\t%(objectname:short)\t%(subject)'])
  if (r.code !== 0) return []
  return text(r).split('\n').filter(Boolean).map((line) => {
    const p = line.split('\t')
    return { name: p[1], current: p[0] === '*', upstream: p[2] || '', hash: p[3] || '', subject: p.slice(4).join('\t') || '' }
  }).sort((a, b) => (a.current === b.current ? a.name.localeCompare(b.name) : a.current ? -1 : 1))
}

async function readRemotes(root) {
  const r = await runGit(root, ['remote', '-v'])
  if (r.code !== 0) return []
  const seen = new Map()
  for (const line of text(r).split('\n').filter(Boolean)) {
    const m = line.match(/^(\S+)\s+(.+?)\s+\((fetch|push)\)$/)
    if (!m || m[3] !== 'fetch') continue
    const slug = parseGithubSlug(m[2])
    seen.set(m[1], { name: m[1], url: redactUrl(m[2]), owner: slug?.owner || '', repo: slug?.repo || '', github: Boolean(slug) })
  }
  return [...seen.values()]
}

function redactUrl(url) {
  return url.replace(/\/\/[^/@]+@/, '//***@')
}

function parseGithubSlug(url) {
  if (typeof url !== 'string') return null
  const raw = url.trim().replace(/\.git$/i, '')
  let m = raw.match(/github\.com[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\/)?$/i)
  if (!m) return null
  return { owner: m[1], repo: m[2] }
}

async function buildState(root, cwd) {
  const [status, branch, commits, branches, remotes, github] = await Promise.all([
    readStatus(root), readBranch(root), readCommits(root), readBranches(root), readRemotes(root), readGithubDir(root),
  ])
  return {
    ok: true,
    cwd,
    root,
    name: path.basename(root),
    branch,
    status,
    commits,
    branches,
    remotes,
    github,
  }
}

/* --------------------------------------------------------------- .github */

function unquote(value) {
  const s = String(value || '').trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1)
  return s
}

function scalar(textValue, key) {
  const re = new RegExp(`^${key}:\\s*(.*)$`)
  for (const line of textValue.split(/\r?\n/)) {
    const m = line.match(re)
    if (m) return unquote(m[1].replace(/\s+#.*$/, ''))
  }
  return ''
}

function indentOf(line) {
  return line.length - line.trimStart().length
}

function yamlList(textValue, key) {
  const lines = textValue.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(new RegExp(`^${key}:\\s*(.*)$`))
    if (!m) continue
    const inline = m[1].trim()
    if (inline.startsWith('[')) return inline.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean)
    if (inline && !inline.startsWith('#')) return [unquote(inline)]
    const items = []
    for (let j = i + 1; j < lines.length; j++) {
      if (!lines[j].trim() || lines[j].trim().startsWith('#')) continue
      if (indentOf(lines[j]) === 0) break
      const item = lines[j].match(/^\s*-\s*(.+?)\s*$/)
      if (item) items.push(unquote(item[1]))
    }
    return items
  }
  return []
}

function nestedKeys(textValue, key) {
  const lines = textValue.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    if (!new RegExp(`^['"]?${key}['"]?:\\s*(?:#.*)?$`).test(lines[i])) continue
    let indent = Infinity
    const keys = []
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]
      if (!line.trim() || line.trim().startsWith('#')) continue
      const ind = indentOf(line)
      if (ind === 0) break
      if (ind < indent) indent = ind
      if (ind === indent) {
        const m = line.trim().match(/^['"]?([^:'"#]+?)['"]?:\s*(?:#.*)?$/)
        if (m) keys.push(m[1].trim())
      }
    }
    return keys
  }
  return []
}

function parseWorkflow(content) {
  let name = scalar(content, 'name')
  let triggers = []
  let inlineOn = content.match(/^(?:'on'|"on"|on):[ \t]*([^\s#][^\r\n]*)$/m)
  if (inlineOn) {
    const value = inlineOn[1].trim()
    if (value.startsWith('[')) triggers = value.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean)
    else if (value) triggers = [unquote(value.replace(/\s+#.*$/, ''))]
  }
  if (!triggers.length) triggers = nestedKeys(content, 'on')
  return { name: name || '', triggers, jobs: nestedKeys(content, 'jobs') }
}

function parseFrontMatter(content) {
  if (!content.startsWith('---')) return {}
  const end = content.indexOf('\n---', 3)
  if (end < 0) return {}
  return content.slice(3, end)
}

function parseIssueTemplate(content, isMarkdown) {
  const front = isMarkdown ? parseFrontMatter(content) : content
  return { name: scalar(front, 'name'), description: scalar(front, 'description'), title: scalar(front, 'title'), labels: yamlList(front, 'labels') }
}

async function readGithubDir(root) {
  const base = path.join(root, '.github')
  let stat
  try { stat = await fs.stat(base) } catch { return null }
  if (!stat.isDirectory()) return null
  const files = []
  async function walk(dir, depth) {
    if (depth > 6 || files.length >= 500) return
    let entries
    try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const item of entries) {
      if (files.length >= 500) return
      const abs = path.join(dir, item.name)
      if (item.isDirectory()) { await walk(abs, depth + 1); continue }
      if (!item.isFile()) continue
      let info
      try { info = await fs.stat(abs) } catch { continue }
      if (info.size > 2 * 1024 * 1024) {
        files.push({ path: path.relative(root, abs).split(path.sep).join('/'), size: info.size, binary: true, truncated: true })
        continue
      }
      let buffer
      try { buffer = await fs.readFile(abs) } catch { continue }
      const binary = buffer.includes(0)
      const limited = buffer.length > MAX_TEXT_FILE
      const content = binary ? '' : buffer.subarray(0, MAX_TEXT_FILE).toString('utf8')
      files.push({ path: path.relative(root, abs).split(path.sep).join('/'), size: info.size, binary, truncated: limited, content })
    }
  }
  await walk(base, 0)
  const workflows = []
  const issueTemplates = []
  const prTemplates = []
  const others = []
  let issueConfig = null
  for (const file of files) {
    const lower = file.path.toLowerCase()
    const baseName = path.posix.basename(lower)
    const ext = path.posix.extname(lower)
    if (lower.startsWith('.github/workflows/') && (ext === '.yml' || ext === '.yaml')) {
      const parsed = file.binary ? { name: '', triggers: [], jobs: [] } : parseWorkflow(file.content)
      workflows.push({ ...file, ...parsed, displayName: parsed.name || path.posix.basename(file.path), kind: 'workflow' })
    } else if (lower.startsWith('.github/issue_template/')) {
      if (baseName === 'config.yml' || baseName === 'config.yaml') {
        issueConfig = { path: file.path, blankIssuesEnabled: scalar(file.content || '', 'blank_issues_enabled') !== 'false' }
      } else if (ext === '.yml' || ext === '.yaml' || ext === '.md') {
        const disabled = lower.endsWith('.disabled')
        const parsed = file.binary ? { name: '', description: '', title: '', labels: [] } : parseIssueTemplate(file.content, ext === '.md')
        issueTemplates.push({ ...file, ...parsed, disabled, displayName: parsed.name || path.posix.basename(file.path), kind: 'issueTemplate' })
      } else others.push({ ...file, kind: 'other' })
    } else if ((baseName === 'pull_request_template.md' && lower === `.github/${baseName}`) || lower.startsWith('.github/pull_request_template/')) {
      const heading = (file.content || '').split(/\r?\n/).find(line => /^#\s+/.test(line.trim()))
      prTemplates.push({ ...file, displayName: heading ? heading.replace(/^#+\s*/, '').trim() : path.posix.basename(file.path), kind: 'prTemplate' })
    } else if (baseName === 'funding.yml' || baseName === 'funding.yaml') {
      const platforms = Object.keys({}).concat((file.content || '').split(/\r?\n/).filter(line => /^[a-zA-Z_]+\s*:/.test(line)).map(line => line.split(':')[0]))
      others.push({ ...file, displayName: path.posix.basename(file.path), platforms, kind: 'funding' })
    } else if (baseName === 'codeowners') others.push({ ...file, displayName: 'CODEOWNERS', kind: 'codeowners' })
    else if (baseName === 'dependabot.yml' || baseName === 'dependabot.yaml') others.push({ ...file, displayName: 'Dependabot', kind: 'dependabot' })
    else others.push({ ...file, displayName: path.posix.basename(file.path), kind: 'other' })
  }
  return { root: '.github', exists: true, files, workflows, issueTemplates, prTemplates, others, issueConfig }
}

/* ---------------------------------------------------------------- diffs */

function splitLines(value) {
  if (!value) return []
  const lines = value.replace(/\r\n?/g, '\n').split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

function buildRows(a, b) {
  const n = a.length
  const m = b.length
  const max = n + m
  const off = max
  let v = new Map([[1, 0]])
  const trace = []
  let done = 0
  outer:
  for (let d = 0; d <= max; d++) {
    trace.push(new Map(v))
    for (let k = -d; k <= d; k += 2) {
      let x
      const down = v.get(k + 1)
      const right = v.get(k - 1)
      if (k === -d || (k !== d && (right === undefined || (down !== undefined && right < down)))) x = down ?? 0
      else x = (right ?? 0) + 1
      let y = x - k
      while (x < n && y < m && a[x] === b[y]) { x++; y++ }
      v.set(k, x)
      if (x >= n && y >= m) { done = d; break outer }
    }
  }
  const ops = []
  let x = n
  let y = m
  for (let d = done; d > 0; d--) {
    const vv = trace[d]
    const k = x - y
    const down = vv.get(k + 1)
    const right = vv.get(k - 1)
    let prevK
    if (k === -d || (k !== d && (right === undefined || (down !== undefined && right < down)))) prevK = k + 1
    else prevK = k - 1
    const prevX = vv.get(prevK) ?? 0
    const prevY = prevX - prevK
    while (x > prevX && y > prevY) { ops.push({ type: 'equal', x: x - 1, y: y - 1 }); x--; y-- }
    if (x === prevX) { ops.push({ type: 'insert', y: y - 1 }); y-- }
    else { ops.push({ type: 'delete', x: x - 1 }); x-- }
  }
  while (x > 0 && y > 0) { ops.push({ type: 'equal', x: x - 1, y: y - 1 }); x--; y-- }
  ops.reverse()
  const rows = []
  let i = 0
  while (i < ops.length) {
    const op = ops[i]
    if (op.type === 'equal') {
      rows.push({ type: 'equal', left: { no: op.x + 1, text: a[op.x] }, right: { no: op.y + 1, text: b[op.y] } })
      i++
      continue
    }
    const dels = []
    const adds = []
    while (i < ops.length && ops[i].type === 'delete') dels.push(ops[i++].x)
    while (i < ops.length && ops[i].type === 'insert') adds.push(ops[i++].y)
    const count = Math.max(dels.length, adds.length)
    for (let j = 0; j < count; j++) {
      const left = j < dels.length ? { no: dels[j] + 1, text: a[dels[j]] } : null
      const right = j < adds.length ? { no: adds[j] + 1, text: b[adds[j]] } : null
      rows.push({ type: left && right ? 'change' : left ? 'delete' : 'insert', left, right })
    }
  }
  return rows
}

function isBinary(buffer) {
  const length = Math.min(buffer.length, 8000)
  for (let i = 0; i < length; i++) if (buffer[i] === 0) return true
  return false
}

async function blob(root, spec) {
  const r = await runGit(root, ['show', spec], { maxBytes: MAX_TEXT_FILE * 2 })
  return r.code === 0 ? r.stdout : Buffer.alloc(0)
}

async function worktreeFile(root, rel) {
  const abs = path.join(root, ...rel.split('/'))
  if (!abs.startsWith(root + path.sep) && abs !== root) return Buffer.alloc(0)
  try { return await fs.readFile(abs) } catch { return Buffer.alloc(0) }
}

async function diffText(root, body) {
  const rel = safeRel(body.path)
  if (!rel) return { ok: false, error: '无效的文件路径' }
  const kind = String(body.kind || 'unstaged')
  const max = MAX_TEXT_FILE * 2
  let oldBuffer
  let newBuffer
  let originalLabel
  let modifiedLabel
  let status = ''
  if (kind === 'untracked') {
    oldBuffer = Buffer.alloc(0)
    newBuffer = await worktreeFile(root, rel)
    originalLabel = '空'
    modifiedLabel = '工作区'
    status = '?'
  } else if (kind === 'staged') {
    const head = await runGit(root, ['rev-parse', '--verify', 'HEAD'])
    oldBuffer = head.code === 0 ? await blob(root, `HEAD:${rel}`) : Buffer.alloc(0)
    newBuffer = await blob(root, `:${rel}`)
    originalLabel = head.code === 0 ? 'HEAD' : '空'
    modifiedLabel = '暂存区'
    status = 'M'
  } else if (kind === 'commit') {
    const sha = await validCommit(root, body.commit)
    if (!sha) return { ok: false, error: '提交不存在' }
    const parent = await runGit(root, ['rev-parse', '--verify', `${sha}^`])
    oldBuffer = parent.code === 0 ? await blob(root, `${sha}^:${rel}`) : Buffer.alloc(0)
    newBuffer = await blob(root, `${sha}:${rel}`)
    originalLabel = parent.code === 0 ? '父提交' : '空'
    modifiedLabel = sha.slice(0, 8)
  } else {
    oldBuffer = await blob(root, `:${rel}`)
    newBuffer = await worktreeFile(root, rel)
    originalLabel = '暂存区'
    modifiedLabel = '工作区'
    status = 'M'
  }
  const base = { ok: true, path: rel, kind, commit: body.commit || null, originalLabel, modifiedLabel, status, originalSize: oldBuffer.length, modifiedSize: newBuffer.length }
  if (isBinary(oldBuffer) || isBinary(newBuffer)) return { ...base, binary: true, rows: [] }
  if (oldBuffer.length >= max || newBuffer.length >= max) return { ...base, tooLarge: true, rows: [] }
  if (body.kind === 'staged' || body.kind === 'commit') base.status = kind === 'staged' ? 'M' : ''
  const a = splitLines(oldBuffer.toString('utf8'))
  const b = splitLines(newBuffer.toString('utf8'))
  if (a.length + b.length > MAX_DIFF_LINES) return { ...base, tooLarge: true, rows: [], originalLines: a.length, modifiedLines: b.length }
  let rows
  try { rows = buildRows(a, b) } catch { return { ...base, tooLarge: true, rows: [], originalLines: a.length, modifiedLines: b.length } }
  let added = 0
  let removed = 0
  for (const row of rows) { if (row.type === 'insert' || row.type === 'change') added++; if (row.type === 'delete' || row.type === 'change') removed++ }
  return { ...base, rows, added, removed, originalLines: a.length, modifiedLines: b.length }
}

/* ----------------------------------------------------------- mutations */

async function stagePaths(root, value) {
  const paths = pathList(value)
  if (!paths) return { ok: false, error: '无效的文件路径列表' }
  const r = await runGit(root, ['add', '-A', '--', ...paths])
  if (r.code !== 0) return { ok: false, error: failMessage(r, '暂存失败') }
  return { ok: true, action: 'stage', paths }
}

async function unstagePaths(root, value) {
  const paths = pathList(value)
  if (!paths) return { ok: false, error: '无效的文件路径列表' }
  const head = await runGit(root, ['rev-parse', '--verify', 'HEAD'])
  let r
  if (head.code === 0) r = await runGit(root, ['restore', '--staged', '--', ...paths])
  else r = await runGit(root, ['rm', '-r', '--cached', '--ignore-unmatch', '-q', '--', ...paths])
  if (r.code !== 0) return { ok: false, error: failMessage(r, '取消暂存失败') }
  return { ok: true, action: 'unstage', paths }
}

async function discardPaths(root, value) {
  const paths = pathList(value)
  if (!paths) return { ok: false, error: '无效的文件路径列表' }
  // Untracked files have no index entry; never delete user files implicitly.
  const tracked = []
  for (const rel of paths) {
    const r = await runGit(root, ['ls-files', '--error-unmatch', '--', rel])
    if (r.code === 0) tracked.push(rel)
  }
  if (!tracked.length) return { ok: false, error: '只能放弃已跟踪文件的未暂存更改，未跟踪文件不会被删除' }
  const r = await runGit(root, ['restore', '--worktree', '--', ...tracked])
  if (r.code !== 0) return { ok: false, error: failMessage(r, '放弃更改失败') }
  return { ok: true, action: 'discard', paths: tracked, skipped: paths.filter(p => !tracked.includes(p)) }
}

async function commitChanges(root, body) {
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!message) return { ok: false, error: '请输入提交消息' }
  if (message.length > 10000) return { ok: false, error: '提交消息过长' }
  const amend = body.amend === true
  const status = await readStatus(root)
  if (!amend && status.staged.length === 0) return { ok: false, error: '暂存区没有可提交的更改，请先暂存文件' }
  const identityArgs = []
  if (body.identity !== undefined && body.identity !== null) {
    const checked = validateCommitIdentity(body.identity)
    if (!checked.ok) return checked
    const { name, email, save } = checked.identity
    if (save) {
      const saved = await saveLocalIdentity(root, name, email)
      if (!saved.ok) return saved
    }
    // Pass identity as process arguments, never through shell interpolation or environment files.
    identityArgs.push('-c', `user.name=${name}`, '-c', `user.email=${email}`)
  } else {
    const identity = await identityStatus(root)
    if (!identity.ok) return identity
    if (!identity.ready) {
      return { ok: false, code: 'IDENTITY_REQUIRED', error: 'Git 无法确定提交身份（姓名和邮箱）。请填写后重试；本次尚未创建提交。' }
    }
  }
  const args = [...identityArgs, 'commit', '-F', '-']
  if (amend) args.push('--amend')
  const r = await runGit(root, args, { input: message, timeoutMs: 60000 })
  if (r.code !== 0) {
    const detail = (r.stderr || '').trim() || (r.stdout ? text(r).trim() : '')
    return { ok: false, error: detail || '提交失败', commitOutput: text(r) }
  }
  const sha = await runGit(root, ['rev-parse', '--short', 'HEAD'])
  return { ok: true, action: 'commit', short: sha.code === 0 ? text(sha).trim() : '', output: text(r) }
}

// Git accepts this form without needing a configured identity or touching the network.
async function identityStatus(root) {
  for (const key of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
    const r = await runGit(root, ['var', key])
    if (r.code === -1) return { ok: false, error: `无法检查 Git 提交身份：${failMessage(r, 'git var failed')}` }
    if (r.code !== 0) return { ok: true, ready: false }
  }
  return { ok: true, ready: true }
}

function validateCommitIdentity(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, code: 'IDENTITY_INVALID', field: 'name', error: '请填写 Git 提交身份中的姓名和邮箱。' }
  }
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''
  if (!name) return { ok: false, code: 'IDENTITY_INVALID', field: 'name', error: '请填写提交者姓名。' }
  if (name.length > 200) return { ok: false, code: 'IDENTITY_INVALID', field: 'name', error: '提交者姓名过长（最多 200 个字符）。' }
  if (/[<>\u0000-\u001f\u007f]/.test(name) || /^\.+$/.test(name)) {
    return { ok: false, code: 'IDENTITY_INVALID', field: 'name', error: '姓名不能包含尖括号、换行或其他控制字符。' }
  }
  if (!email) return { ok: false, code: 'IDENTITY_INVALID', field: 'email', error: '请填写提交者邮箱。' }
  if (email.length > 254 || !/^[^\s@<>()\[\],;:\\"]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(email)) {
    return { ok: false, code: 'IDENTITY_INVALID', field: 'email', error: '请输入有效的邮箱地址，例如 name@example.com。' }
  }
  const local = email.slice(0, email.indexOf('@'))
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return { ok: false, code: 'IDENTITY_INVALID', field: 'email', error: '请输入有效的邮箱地址，例如 name@example.com。' }
  }
  return { ok: true, identity: { name, email, save: input.save === true } }
}

async function saveLocalIdentity(root, name, email) {
  for (const [key, value] of [['user.name', name], ['user.email', email]]) {
    const r = await runGit(root, ['config', '--local', '--replace-all', key, value])
    if (r.code !== 0) {
      const reason = (r.stderr || '').trim() || (r.stdout ? text(r).trim() : '')
      return { ok: false, code: 'IDENTITY_SAVE_FAILED', error: `无法保存 Git 提交身份到当前仓库：${reason || 'git config 失败'}` }
    }
  }
  return { ok: true }
}

const NETWORK_TIMEOUT = 120000

function safeRemoteName(value) {
  if (typeof value !== 'string') return ''
  const name = value.trim()
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name) ? name : ''
}

function redactRemote(value) {
  return String(value || '').replace(/((?:https?|ssh|git|ftp):\/\/)[^/@\s]+@/gi, '$1***@')
}

function remoteFailure(r, fallback) {
  return redactRemote(failMessage(r, fallback) || (r.stdout ? text(r).trim() : '') || fallback)
}

function remoteSummary(r) {
  return redactRemote([text(r).trim(), String(r.stderr || '').trim()].filter(Boolean).join('\n'))
}

function requireNamedBranch(branch) {
  if (branch.detached) return '当前处于分离 HEAD 状态，请先切换到命名分支'
  if (branch.unborn || !branch.name || branch.name.startsWith('HEAD ')) return '当前分支尚无提交，请先完成首次提交'
  if (!validBranch(branch.name)) return '当前分支名称无效'
  return ''
}

async function chooseRemote(root, requested) {
  if (typeof requested === 'string' && requested.trim()) {
    const name = safeRemoteName(requested)
    if (!name) return { ok: false, error: '无效的远程仓库名称' }
    const check = await runGit(root, ['remote', 'get-url', '--', name])
    if (check.code !== 0) return { ok: false, error: `未找到远程仓库：${name}` }
    return { ok: true, name }
  }
  const listed = await runGit(root, ['remote'])
  if (listed.code !== 0) return { ok: false, error: remoteFailure(listed, '读取远程仓库失败') }
  const names = text(listed).split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  if (!names.length) return { ok: false, error: '尚未配置远程仓库，请先运行 git remote add origin <url>' }
  return { ok: true, name: names.includes('origin') ? 'origin' : names[0] }
}

async function publishBranch(root, requestedRemote) {
  const branch = await readBranch(root)
  const branchError = requireNamedBranch(branch)
  if (branchError) return { ok: false, action: 'publishBranch', error: branchError }
  if (branch.upstream) return { ok: false, action: 'publishBranch', error: `当前分支已跟踪 ${branch.upstream}` }
  const remote = await chooseRemote(root, requestedRemote)
  if (!remote.ok) return { ok: false, action: 'publishBranch', error: remote.error }
  const r = await runGit(root, ['push', '--set-upstream', remote.name, branch.name], { timeoutMs: NETWORK_TIMEOUT })
  if (r.code !== 0) return { ok: false, action: 'publishBranch', error: remoteFailure(r, '发布分支失败'), summary: remoteSummary(r) }
  return { ok: true, action: 'publishBranch', remote: remote.name, branch: branch.name, upstream: `${remote.name}/${branch.name}`, summary: remoteSummary(r) }
}

async function pushBranch(root) {
  const branch = await readBranch(root)
  const branchError = requireNamedBranch(branch)
  if (branchError) return { ok: false, action: 'push', error: branchError }
  if (!branch.upstream) return { ok: false, action: 'push', error: '当前分支尚未设置上游分支，请先发布分支' }
  const r = await runGit(root, ['push'], { timeoutMs: NETWORK_TIMEOUT })
  if (r.code !== 0) return { ok: false, action: 'push', error: remoteFailure(r, '推送失败'), summary: remoteSummary(r) }
  return { ok: true, action: 'push', upstream: branch.upstream, summary: remoteSummary(r) }
}

async function pullBranch(root) {
  const branch = await readBranch(root)
  const branchError = requireNamedBranch(branch)
  if (branchError) return { ok: false, action: 'pull', error: branchError }
  if (!branch.upstream) return { ok: false, action: 'pull', error: '当前分支尚未设置上游分支，无法拉取' }
  const r = await runGit(root, ['pull', '--ff-only'], { timeoutMs: NETWORK_TIMEOUT })
  if (r.code !== 0) return { ok: false, action: 'pull', error: `拉取失败（仅允许快进合并）：${remoteFailure(r, '无法拉取上游更改')}`, summary: remoteSummary(r) }
  return { ok: true, action: 'pull', upstream: branch.upstream, summary: remoteSummary(r) }
}

async function syncBranch(root, body = {}) {
  const branch = await readBranch(root)
  const branchError = requireNamedBranch(branch)
  if (branchError) return { ok: false, action: 'sync', error: branchError }
  if (!branch.upstream) {
    const published = await publishBranch(root, body.remote)
    return published.ok ? { ...published, action: 'sync' } : { ...published, action: 'sync' }
  }
  const pulled = await pullBranch(root)
  if (!pulled.ok) return { ok: false, action: 'sync', phase: 'pull', error: pulled.error, summary: pulled.summary || '' }
  const pushed = await pushBranch(root)
  if (!pushed.ok) return { ok: false, action: 'sync', phase: 'push', error: pushed.error, summary: [pulled.summary, pushed.summary].filter(Boolean).join('\n') }
  return { ok: true, action: 'sync', upstream: branch.upstream, summary: [pulled.summary, pushed.summary].filter(Boolean).join('\n') }
}

async function fetchRemotes(root) {
  const remote = await chooseRemote(root, '')
  if (!remote.ok) return { ok: false, action: 'fetch', error: remote.error }
  const r = await runGit(root, ['fetch', '--prune'], { timeoutMs: NETWORK_TIMEOUT })
  if (r.code !== 0) return { ok: false, action: 'fetch', error: remoteFailure(r, '获取远程更新失败'), summary: remoteSummary(r) }
  return { ok: true, action: 'fetch', summary: remoteSummary(r) }
}

async function commitAndPush(root, body) {
  const committed = await commitChanges(root, body)
  if (!committed.ok) return committed
  const branch = await readBranch(root)
  const pushed = branch.upstream ? await pushBranch(root) : await publishBranch(root, body.remote)
  if (!pushed.ok) {
    return { ok: false, action: 'commitAndPush', committed: true, short: committed.short, phase: 'push', error: `提交 ${committed.short} 已创建，但推送失败：${pushed.error}`, summary: pushed.summary || '' }
  }
  return { ok: true, action: 'commitAndPush', committed: true, short: committed.short, upstream: pushed.upstream || branch.upstream, summary: pushed.summary || '' }
}

async function switchBranch(root, value) {
  const name = validBranch(value)
  if (!name) return { ok: false, error: '无效的分支名称' }
  const r = await runGit(root, ['switch', '--', name], { timeoutMs: 60000 })
  if (r.code !== 0) return { ok: false, error: failMessage(r, '切换分支失败') }
  return { ok: true, action: 'switchBranch', branch: name }
}

async function createBranch(root, value) {
  const name = validBranch(value)
  if (!name) return { ok: false, error: '无效的分支名称' }
  const check = await runGit(root, ['check-ref-format', '--branch', name])
  if (check.code !== 0) return { ok: false, error: '分支名称不符合 Git 规范' }
  const exists = await runGit(root, ['show-ref', '--verify', '--quiet', `refs/heads/${name}`])
  if (exists.code === 0) return { ok: false, error: `分支 ${name} 已存在` }
  const r = await runGit(root, ['switch', '-c', name])
  if (r.code !== 0) return { ok: false, error: failMessage(r, '创建分支失败') }
  return { ok: true, action: 'createBranch', branch: name }
}

async function commitDetail(root, value) {
  const sha = await validCommit(root, value)
  if (!sha) return { ok: false, error: '提交不存在' }
  const meta = await runGit(root, ['show', '-s', '--date=short', '--format=%H%x1f%h%x1f%an%x1f%ae%x1f%ad%x1f%P%x1f%D%x1f%s', sha])
  if (meta.code !== 0) return { ok: false, error: failMessage(meta, '读取提交失败') }
  const p = text(meta).trim().split('\x1f')
  const commit = { hash: p[0], short: p[1], author: p[2], email: p[3], date: p[4], parents: p[5] ? p[5].split(' ') : [], refs: p[6] || '', subject: p.slice(7).join('\x1f') }
  const r = await runGit(root, ['diff-tree', '--no-commit-id', '--name-status', '-r', '-M', '--root', '-m', '--first-parent', sha])
  const files = []
  if (r.code === 0) {
    for (const line of text(r).split('\n').filter(Boolean)) {
      const parts = line.split('\t')
      if (parts.length < 2) continue
      const code = parts[0][0]
      if ((code === 'R' || code === 'C') && parts.length >= 3) files.push({ path: safeRel(parts[2]) || parts[2], origPath: parts[1], code, label: LABELS[code] || code })
      else files.push({ path: safeRel(parts[1]) || parts[1], code, label: LABELS[code] || code })
    }
  }
  const stat = await runGit(root, ['show', '--stat', '--oneline', '--format=', sha])
  return { ok: true, commit, files, stat: text(stat).trim(), message: text(meta).trim() }
}

/* ----------------------------------------------------------- online API */

async function readToken() {
  try {
    const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
    const raw = await fs.readFile(path.join(home, 'plugin-data', 'github-panel.json'), 'utf8')
    const parsed = JSON.parse(raw)
    return typeof parsed?.token === 'string' && parsed.token ? parsed.token : null
  } catch { return null }
}

async function fetchJson(url, token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'rq-feng-git-workbench', 'X-GitHub-Api-Version': '2022-11-28' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(REMOTE_TIMEOUT) })
  if (!response.ok) {
    const remaining = response.headers.get('x-ratelimit-remaining')
    let reason = `GitHub API ${response.status}`
    if (response.status === 401) reason = 'GitHub 令牌无效或已过期（401）'
    else if (response.status === 403 && remaining === '0') reason = 'GitHub API 速率限制已用尽（403）'
    else if (response.status === 404) reason = '仓库或资源不可见（404），可能是私有仓库或名称不匹配'
    else if (response.status >= 500) reason = `GitHub 服务暂时不可用（${response.status}）`
    const error = new Error(reason)
    error.status = response.status
    throw error
  }
  return response.json()
}

function friendlyNetworkError(error) {
  const code = error?.cause?.code || error?.code || ''
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError' || code === 'UND_ERR_CONNECT_TIMEOUT') return `连接 GitHub 超时（${REMOTE_TIMEOUT / 1000} 秒）`
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return '无法解析 api.github.com（DNS 或网络不可用）'
  if (code === 'ECONNREFUSED' || code === 'ECONNRESET' || code === 'UND_ERR_SOCKET') return `无法连接 api.github.com（${code}）`
  if (/certificate|CERT|SSL|TLS/i.test(String(error?.message))) return '与 api.github.com 的 TLS 握手失败（证书或代理问题）'
  return String(error?.message || error)
}

async function remoteState(body) {
  const owner = String(body.owner || '')
  const repo = String(body.repo || '')
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return { ok: false, error: '无效的 GitHub 仓库标识' }
  const token = await readToken()
  const key = `${owner}/${repo}`
  const cached = remoteCache.get(key)
  if (cached && Date.now() - cached.at < 60000 && body.refresh !== true) return { ...cached.value, cached: true }
  const base = (process.env.DSH_GITHUB_API_BASE || 'https://api.github.com').replace(/\/$/, '')
  const enc = `${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  const errors = []
  try {
    const data = await fetchJson(`${base}/repos/${enc}`, token)
    const [pullsRaw, issuesRaw, runsRaw] = await Promise.allSettled([
      fetchJson(`${base}/repos/${enc}/pulls?state=open&per_page=8&sort=updated&direction=desc`, token),
      fetchJson(`${base}/repos/${enc}/issues?state=open&per_page=12&sort=updated&direction=desc`, token),
      fetchJson(`${base}/repos/${enc}/actions/runs?per_page=8`, token),
    ])
    const warning = []
    const pulls = pullsRaw.status === 'fulfilled' && Array.isArray(pullsRaw.value)
      ? pullsRaw.value.map(p => ({ number: p.number, title: p.title, user: p.user?.login || '', head: p.head?.ref || '', base: p.base?.ref || '', htmlUrl: p.html_url, updatedAt: p.updated_at, draft: Boolean(p.draft) }))
      : (warning.push('Pull Requests：' + friendlyNetworkError(pullsRaw.reason)), [])
    const issues = issuesRaw.status === 'fulfilled' && Array.isArray(issuesRaw.value)
      ? issuesRaw.value.filter(i => !i.pull_request).slice(0, 8).map(i => ({ number: i.number, title: i.title, user: i.user?.login || '', labels: (i.labels || []).map(l => typeof l === 'string' ? l : l.name), htmlUrl: i.html_url, updatedAt: i.updated_at }))
      : (warning.push('Issues：' + friendlyNetworkError(issuesRaw.reason)), [])
    const runs = runsRaw.status === 'fulfilled' && Array.isArray(runsRaw.value?.workflow_runs)
      ? runsRaw.value.workflow_runs.slice(0, 8).map(r => ({ id: r.id, name: r.name, displayTitle: r.display_title, status: r.status, conclusion: r.conclusion, event: r.event, branch: r.head_branch, number: r.run_number, htmlUrl: r.html_url, updatedAt: r.updated_at }))
      : (warning.push('Actions：' + friendlyNetworkError(runsRaw.reason)), [])
    const value = {
      ok: true,
      fetchedAt: Date.now(),
      authenticated: Boolean(token),
      warning,
      repo: {
        fullName: data.full_name, description: data.description || '', stars: data.stargazers_count || 0, forks: data.forks_count || 0,
        defaultBranch: data.default_branch || '', htmlUrl: data.html_url, private: Boolean(data.private), openIssues: data.open_issues_count || 0,
      },
      pulls, issues, runs,
    }
    remoteCache.set(key, { at: Date.now(), value })
    return value
  } catch (error) {
    const friendly = error?.status ? String(error.message) : friendlyNetworkError(error)
    if (cached) return { ...cached.value, cached: true, stale: true, warning: [`在线刷新失败，显示上次缓存：${friendly}`] }
    return { ok: false, error: friendly, network: !error?.status }
  }
}

// Exported for offline tests only; not part of the Cordis service surface.
export const __test = { dispatch, remoteState, parseGithubSlug, parseWorkflow, parseIssueTemplate, buildRows, redactUrl, validBranch, safeRel, validateCommitIdentity }
