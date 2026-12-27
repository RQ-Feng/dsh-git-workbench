import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { __test } from '../index.js'

const { dispatch, remoteState, parseGithubSlug, parseWorkflow, parseIssueTemplate, buildRows, redactUrl, validBranch, safeRel } = __test

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim()
}

test('pure helpers: remote URLs, paths, branches and diff rows', () => {
  assert.deepEqual(parseGithubSlug('https://github.com/example-owner/example-repo.git'), { owner: 'example-owner', repo: 'example-repo' })
  assert.deepEqual(parseGithubSlug('git@github.com:owner/repo.git'), { owner: 'owner', repo: 'repo' })
  assert.deepEqual(parseGithubSlug('ssh://git@github.com/owner/repo/'), { owner: 'owner', repo: 'repo' })
  assert.equal(parseGithubSlug('https://gitlab.com/owner/repo'), null)
  assert.equal(redactUrl('https://example-user:example-password@github.com/example-owner/example-repo.git'), 'https://***@github.com/example-owner/example-repo.git')
  assert.equal(safeRel('src/app.js'), 'src/app.js')
  assert.equal(safeRel('../secret'), null)
  assert.equal(safeRel('/etc/passwd'), null)
  assert.equal(safeRel('C:\\Windows\\win.ini'), null)
  assert.equal(validBranch('feature/test'), 'feature/test')
  assert.equal(validBranch('--upload-pack=x'), null)
  const rows = buildRows(['same', 'old'], ['same', 'new', 'added'])
  assert.deepEqual(rows.map(r => r.type), ['equal', 'change', 'insert'])
  assert.deepEqual(rows[1].left, { no: 2, text: 'old' })
  assert.deepEqual(rows[2].right, { no: 3, text: 'added' })
})

test('parses GitHub workflow and issue template metadata without YAML dependencies', () => {
  const workflow = parseWorkflow('name: CI Build\non:\n  push:\n    branches: [main]\n  pull_request:\njobs:\n  build:\n    runs-on: ubuntu-latest\n  test:\n    runs-on: ubuntu-latest\n')
  assert.equal(workflow.name, 'CI Build')
  assert.deepEqual(workflow.triggers, ['push', 'pull_request'])
  assert.deepEqual(workflow.jobs, ['build', 'test'])
  const issue = parseIssueTemplate('---\nname: "Bug report"\ndescription: Something broke\nlabels: [bug, triage]\n---\nbody\n', true)
  assert.equal(issue.name, 'Bug report')
  assert.equal(issue.description, 'Something broke')
  assert.deepEqual(issue.labels, ['bug', 'triage'])
})

test('local Git lifecycle + .github recognition + safe discard', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vsg-test-'))
  try {
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Test User')
    git(root, 'config', 'user.email', 'test@example.com')
    git(root, 'config', 'commit.gpgsign', 'false')
    await fs.mkdir(path.join(root, '.github', 'workflows'), { recursive: true })
    await fs.mkdir(path.join(root, '.github', 'ISSUE_TEMPLATE'), { recursive: true })
    await fs.writeFile(path.join(root, '.github', 'workflows', 'ci.yml'), 'name: CI\non: [push, pull_request]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n')
    await fs.writeFile(path.join(root, '.github', 'ISSUE_TEMPLATE', 'bug.yml'), 'name: Bug report\ndescription: Report a problem\nlabels: [bug]\nbody:\n  - type: textarea\n')
    await fs.writeFile(path.join(root, 'README.md'), 'hello\n')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'initial')
    git(root, 'remote', 'add', 'origin', 'https://github.com/example/demo.git')

    let state = await dispatch({ action: 'state', cwd: root })
    assert.equal(state.ok, true)
    assert.equal(state.branch.name, 'main')
    assert.equal(state.branch.unborn, false)
    assert.equal(state.github.exists, true)
    assert.equal(state.github.workflows[0].displayName, 'CI')
    assert.deepEqual(state.github.workflows[0].triggers, ['push', 'pull_request'])
    assert.deepEqual(state.github.workflows[0].jobs, ['build'])
    assert.equal(state.github.issueTemplates[0].name, 'Bug report')
    assert.equal(state.remotes[0].github, true)
    assert.deepEqual([state.remotes[0].owner, state.remotes[0].repo], ['example', 'demo'])
    assert.equal(state.commits[0].subject, 'initial')

    await fs.writeFile(path.join(root, 'README.md'), 'hello\nworld\n')
    await fs.writeFile(path.join(root, 'new-file.txt'), 'not committed\n')
    state = await dispatch({ action: 'state', cwd: root })
    assert.ok(state.status.unstaged.some(e => e.path === 'README.md'))
    assert.ok(state.status.untracked.some(e => e.path === 'new-file.txt'))

    const untrackedDiff = await dispatch({ action: 'diff', cwd: root, path: 'README.md', kind: 'unstaged' })
    assert.equal(untrackedDiff.ok, true)
    assert.equal(untrackedDiff.added, 1)
    assert.equal(untrackedDiff.removed, 0)
    assert.equal(untrackedDiff.rows.at(-1).right.text, 'world')
    assert.equal((await dispatch({ action: 'diff', cwd: root, path: '../outside', kind: 'unstaged' })).ok, false)

    const discarded = await dispatch({ action: 'discard', cwd: root, paths: ['README.md', 'new-file.txt'] })
    assert.equal(discarded.ok, true)
    assert.deepEqual(discarded.paths, ['README.md'])
    assert.equal(await fs.readFile(path.join(root, 'README.md'), 'utf8'), 'hello\n')
    assert.equal(await fs.readFile(path.join(root, 'new-file.txt'), 'utf8'), 'not committed\n')

    assert.equal((await dispatch({ action: 'commit', cwd: root, message: 'nothing staged' })).ok, false)
    assert.equal((await dispatch({ action: 'stage', cwd: root, paths: ['README.md', 'new-file.txt'] })).ok, true)
    const stagedDiff = await dispatch({ action: 'diff', cwd: root, path: 'README.md', kind: 'staged' })
    assert.equal(stagedDiff.ok, true)
    assert.equal(stagedDiff.originalLabel, 'HEAD')
    const committed = await dispatch({ action: 'commit', cwd: root, message: 'second commit' })
    assert.equal(committed.ok, true, committed.error)
    state = await dispatch({ action: 'state', cwd: root })
    assert.equal(state.commits[0].subject, 'second commit')
    assert.equal(state.status.staged.length, 0)
    const detail = await dispatch({ action: 'commitDetail', cwd: root, commit: state.commits[0].hash })
    assert.equal(detail.ok, true)
    assert.ok(detail.files.some(f => f.path === 'new-file.txt'))
    const commitDiff = await dispatch({ action: 'diff', cwd: root, path: 'new-file.txt', kind: 'commit', commit: state.commits[0].hash })
    assert.equal(commitDiff.ok, true)
    assert.equal(commitDiff.rows.at(-1).right.text, 'not committed')

    assert.equal((await dispatch({ action: 'createBranch', cwd: root, name: 'feature/test' })).ok, true)
    assert.equal((await dispatch({ action: 'state', cwd: root })).branch.name, 'feature/test')
    assert.equal((await dispatch({ action: 'switchBranch', cwd: root, name: 'main' })).ok, true)
    assert.equal((await dispatch({ action: 'state', cwd: root })).branch.name, 'main')
    assert.equal((await dispatch({ action: 'switchBranch', cwd: root, name: '--bad' })).ok, false)
    assert.equal((await dispatch({ action: 'state', cwd: path.join(root, 'missing') })).code, 'NO_CWD')
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})

test('remote workflow: publish, commit and push, sync, fast-forward guard, and partial commit reporting', async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'vsg-remote-'))
  const root = path.join(base, 'work')
  const bare = path.join(base, 'remote.git')
  const peer = path.join(base, 'peer')
  try {
    await fs.mkdir(root)
    git(base, 'init', '--bare', bare)
    git(bare, 'symbolic-ref', 'HEAD', 'refs/heads/main')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Test User')
    git(root, 'config', 'user.email', 'test@example.com')
    git(root, 'config', 'commit.gpgsign', 'false')
    git(root, 'config', 'pull.ff', 'only')
    await fs.writeFile(path.join(root, 'README.md'), 'base\n')
    git(root, 'add', 'README.md')
    git(root, 'commit', '-m', 'base')
    git(root, 'remote', 'add', 'origin', bare)

    let state = await dispatch({ action: 'state', cwd: root })
    assert.equal(state.branch.name, 'main')
    assert.equal(state.branch.unborn, false)
    assert.equal(state.branch.upstream, '')
    assert.equal(state.remotes[0].name, 'origin')

    // A new local branch has no upstream yet: plain push/pull refuse, publish sets it.
    assert.equal((await dispatch({ action: 'push', cwd: root })).ok, false)
    assert.equal((await dispatch({ action: 'pull', cwd: root })).ok, false)
    assert.equal((await dispatch({ action: 'publishBranch', cwd: root, remote: '--upload-pack=bad' })).ok, false)
    assert.equal((await dispatch({ action: 'publishBranch', cwd: root, remote: 'missing' })).ok, false)
    const published = await dispatch({ action: 'publishBranch', cwd: root })
    assert.equal(published.ok, true, published.error)
    assert.equal(published.upstream, 'origin/main')
    assert.equal(git(bare, 'log', '-1', '--format=%s', 'main'), 'base')
    state = await dispatch({ action: 'state', cwd: root })
    assert.equal(state.branch.upstream, 'origin/main')
    assert.deepEqual([state.branch.ahead, state.branch.behind], [0, 0])

    // Commit & Push: one UI action produces a local commit and advances the bare remote.
    await fs.writeFile(path.join(root, 'pushed.txt'), 'from plugin\n')
    assert.equal((await dispatch({ action: 'stage', cwd: root, paths: ['pushed.txt'] })).ok, true)
    const both = await dispatch({ action: 'commitAndPush', cwd: root, message: 'plugin: commit and push' })
    assert.equal(both.ok, true, both.error)
    assert.equal(both.committed, true)
    assert.equal(both.short.length, 7)
    assert.equal(git(bare, 'log', '-1', '--format=%s', 'main'), 'plugin: commit and push')
    state = await dispatch({ action: 'state', cwd: root })
    assert.equal(state.commits[0].subject, 'plugin: commit and push')
    assert.deepEqual([state.branch.ahead, state.branch.behind], [0, 0])

    // Another clone advances the remote. Fetch refreshes tracking without touching HEAD.
    git(base, 'clone', bare, peer)
    git(peer, 'config', 'user.name', 'Peer User')
    git(peer, 'config', 'user.email', 'peer@example.com')
    git(peer, 'config', 'commit.gpgsign', 'false')
    await fs.writeFile(path.join(peer, 'remote.txt'), 'from peer\n')
    git(peer, 'add', 'remote.txt')
    git(peer, 'commit', '-m', 'peer: remote change')
    git(peer, 'push', 'origin', 'main')
    const fetched = await dispatch({ action: 'fetch', cwd: root })
    assert.equal(fetched.ok, true, fetched.error)
    state = await dispatch({ action: 'state', cwd: root })
    assert.deepEqual([state.branch.ahead, state.branch.behind], [0, 1])
    assert.equal(await fs.access(path.join(root, 'remote.txt')).then(() => true, () => false), false)

    const pulled = await dispatch({ action: 'pull', cwd: root })
    assert.equal(pulled.ok, true, pulled.error)
    assert.equal(await fs.readFile(path.join(root, 'remote.txt'), 'utf8'), 'from peer\n')
    state = await dispatch({ action: 'state', cwd: root })
    assert.deepEqual([state.branch.ahead, state.branch.behind], [0, 0])

    // Sync with local-only commits pushes them and leaves no tracking delta.
    await fs.writeFile(path.join(root, 'local.txt'), 'local work\n')
    git(root, 'add', 'local.txt')
    git(root, 'commit', '-m', 'local: sync me')
    state = await dispatch({ action: 'state', cwd: root })
    assert.deepEqual([state.branch.ahead, state.branch.behind], [1, 0])
    const synced = await dispatch({ action: 'sync', cwd: root })
    assert.equal(synced.ok, true, synced.error)
    assert.equal(git(bare, 'log', '-1', '--format=%s', 'main'), 'local: sync me')
    state = await dispatch({ action: 'state', cwd: root })
    assert.deepEqual([state.branch.ahead, state.branch.behind], [0, 0])

    // Create a genuine divergence. Sync must refuse the non-fast-forward pull and must not push.
    git(peer, 'pull', '--ff-only', 'origin', 'main')
    await fs.writeFile(path.join(peer, 'remote-2.txt'), 'remote again\n')
    git(peer, 'add', 'remote-2.txt')
    git(peer, 'commit', '-m', 'peer: diverge')
    git(peer, 'push', 'origin', 'main')
    await fs.writeFile(path.join(root, 'local-2.txt'), 'local again\n')
    git(root, 'add', 'local-2.txt')
    git(root, 'commit', '-m', 'local: diverge')
    assert.equal((await dispatch({ action: 'fetch', cwd: root })).ok, true)
    state = await dispatch({ action: 'state', cwd: root })
    assert.deepEqual([state.branch.ahead, state.branch.behind], [1, 1])
    const remoteBefore = git(bare, 'rev-parse', 'main')
    const rejected = await dispatch({ action: 'sync', cwd: root })
    assert.equal(rejected.ok, false)
    assert.equal(rejected.phase, 'pull')
    assert.equal(git(bare, 'rev-parse', 'main'), remoteBefore)

    // Commit & Push reports that the commit already exists even when push is rejected as non-fast-forward.
    await fs.writeFile(path.join(root, 'staged-after-diverge.txt'), 'kept locally\n')
    assert.equal((await dispatch({ action: 'stage', cwd: root, paths: ['staged-after-diverge.txt'] })).ok, true)
    const partial = await dispatch({ action: 'commitAndPush', cwd: root, message: 'local: commit survives failed push' })
    assert.equal(partial.ok, false)
    assert.equal(partial.committed, true)
    assert.equal(partial.short.length, 7)
    assert.match(partial.error, /已创建.*推送失败/)
    assert.equal(git(root, 'log', '-1', '--format=%s'), 'local: commit survives failed push')
    assert.equal(git(bare, 'rev-parse', 'main'), remoteBefore)

    // An empty staging area must not create a commit or contact the remote.
    const nothing = await dispatch({ action: 'commitAndPush', cwd: root, message: 'nothing staged' })
    assert.equal(nothing.ok, false)
    assert.equal(nothing.committed, undefined)
    assert.equal(git(root, 'log', '-1', '--format=%s'), 'local: commit survives failed push')
  } finally {
    await fs.rm(base, { recursive: true, force: true })
  }
})

test('GitHub online metadata maps REST responses and falls back cleanly on network failure', async () => {
  const seen = []
  const server = http.createServer((req, res) => {
    seen.push(req.url)
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/repos/acme/widgets') return res.end(JSON.stringify({ full_name: 'acme/widgets', description: 'Widgets', stargazers_count: 42, forks_count: 7, default_branch: 'main', html_url: 'https://github.com/acme/widgets', private: false }))
    if (req.url.startsWith('/repos/acme/widgets/pulls')) return res.end(JSON.stringify([{ number: 3, title: 'Fix', user: { login: 'alice' }, head: { ref: 'fix' }, base: { ref: 'main' }, html_url: 'https://github.com/acme/widgets/pull/3', updated_at: new Date().toISOString(), draft: false }]))
    if (req.url.startsWith('/repos/acme/widgets/issues')) return res.end(JSON.stringify([{ number: 4, title: 'Bug', user: { login: 'bob' }, labels: [{ name: 'bug' }, 'help wanted'], html_url: 'https://github.com/acme/widgets/issues/4', updated_at: new Date().toISOString() }, { number: 3, title: 'PR duplicate', user: { login: 'alice' }, labels: [], html_url: 'x', updated_at: new Date().toISOString(), pull_request: {} }]))
    if (req.url.startsWith('/repos/acme/widgets/actions/runs')) return res.end(JSON.stringify({ workflow_runs: [{ id: 9, name: 'CI', display_title: 'Fix tests', status: 'completed', conclusion: 'success', event: 'push', head_branch: 'main', run_number: 12, html_url: 'https://github.com/acme/widgets/actions/runs/9', updated_at: new Date().toISOString() }] }))
    res.statusCode = 404
    res.end('{}')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const oldBase = process.env.DSH_GITHUB_API_BASE
  const oldHome = process.env.DSH_HOME
  const tempHome = await fs.mkdtemp(path.join(os.tmpdir(), 'vsg-home-'))
  try {
    process.env.DSH_GITHUB_API_BASE = `http://127.0.0.1:${server.address().port}`
    process.env.DSH_HOME = tempHome
    let data = await remoteState({ owner: 'acme', repo: 'widgets', refresh: true })
    assert.equal(data.ok, true, data.error)
    assert.equal(data.repo.stars, 42)
    assert.equal(data.authenticated, false)
    assert.deepEqual(data.pulls.map(p => p.number), [3])
    assert.deepEqual(data.issues.map(i => i.number), [4])
    assert.deepEqual(data.issues[0].labels, ['bug', 'help wanted'])
    assert.equal(data.runs[0].conclusion, 'success')
    assert.equal(data.runs[0].displayTitle, 'Fix tests')
    assert.equal(data.cached, undefined)
    const before = seen.length
    data = await remoteState({ owner: 'acme', repo: 'widgets' })
    assert.equal(data.cached, true)
    assert.equal(seen.length, before)
    assert.equal((await remoteState({ owner: '../bad', repo: 'x' })).ok, false)
    server.close()
    await new Promise(resolve => server.once('close', resolve))
    const offline = await remoteState({ owner: 'other', repo: 'offline', refresh: true })
    assert.equal(offline.ok, false, 'uncached network failure should report ok:false')
    assert.equal(offline.network, true)
    const cachedOffline = await remoteState({ owner: 'acme', repo: 'widgets', refresh: true })
    assert.equal(cachedOffline.ok, true, 'cached data should survive failed refresh')
    assert.equal(cachedOffline.stale, true)
    assert.ok(cachedOffline.warning.length > 0)
  } finally {
    if (oldBase === undefined) delete process.env.DSH_GITHUB_API_BASE; else process.env.DSH_GITHUB_API_BASE = oldBase
    if (oldHome === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = oldHome
    try { server.close() } catch { /* already closed */ }
    await fs.rm(tempHome, { recursive: true, force: true })
  }
})
