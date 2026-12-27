import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { __test } from '../index.js'

const { dispatch } = __test

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim()
}

test('missing Git identity prompts, accepts a one-time fallback and can save it locally', async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'vsg-identity-'))
  const root = path.join(base, 'repo')
  const bare = path.join(base, 'remote.git')
  const envKeys = [
    'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL', 'EMAIL',
    'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0',
  ]
  const savedEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]))
  const gitStatus = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: process.env }).status
  try {
    await fs.mkdir(root)
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'commit.gpgsign', 'false')
    git(base, 'init', '--bare', bare)
    git(root, 'remote', 'add', 'origin', bare)
    await fs.writeFile(path.join(root, 'first.txt'), 'first\n')
    git(root, 'add', 'first.txt')

    // Simulate a machine with no usable name/email, while still allowing explicit -c values.
    const emptyConfig = path.join(base, 'empty.gitconfig')
    await fs.writeFile(emptyConfig, '')
    for (const key of envKeys) delete process.env[key]
    process.env.GIT_CONFIG_GLOBAL = emptyConfig
    process.env.GIT_CONFIG_NOSYSTEM = '1'
    process.env.GIT_CONFIG_COUNT = '1'
    process.env.GIT_CONFIG_KEY_0 = 'user.useConfigOnly'
    process.env.GIT_CONFIG_VALUE_0 = 'true'

    assert.deepEqual(await dispatch({ action: 'identity', cwd: root }), { ok: true, ready: false })
    let result = await dispatch({ action: 'commit', cwd: root, message: 'must not be created' })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'IDENTITY_REQUIRED')
    result = await dispatch({ action: 'commitAndPush', cwd: root, message: 'must not be pushed' })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'IDENTITY_REQUIRED')
    assert.equal(result.committed, undefined)
    assert.notEqual(gitStatus(root, 'rev-parse', '--verify', 'HEAD'), 0)
    assert.notEqual(gitStatus(bare, 'rev-parse', '--verify', 'refs/heads/main'), 0)
    assert.notEqual(gitStatus(root, 'config', '--local', '--get', 'user.name'), 0)
    assert.notEqual(gitStatus(root, 'config', '--local', '--get', 'user.email'), 0)

    for (const [identity, field] of [
      [{ name: '   ', email: 'ok@example.com' }, 'name'],
      [{ name: 'Bad<Name>', email: 'ok@example.com' }, 'name'],
      [{ name: 'Bad\nName', email: 'ok@example.com' }, 'name'],
      [{ name: 'Fallback', email: '' }, 'email'],
      [{ name: 'Fallback', email: 'not-an-email' }, 'email'],
      [{ name: 'Fallback', email: 'name@example.com\n-c core.pager=evil' }, 'email'],
      [{ name: 'Fallback', email: 'a@b' }, 'email'],
      [{ name: 'Fallback', email: 'a..b@example.com' }, 'email'],
    ]) {
      result = await dispatch({ action: 'commit', cwd: root, message: 'invalid identity', identity })
      assert.equal(result.ok, false)
      assert.equal(result.code, 'IDENTITY_INVALID')
      assert.equal(result.field, field)
    }
    assert.notEqual(gitStatus(root, 'rev-parse', '--verify', 'HEAD'), 0)
    assert.notEqual(gitStatus(root, 'config', '--local', '--get', 'user.name'), 0)

    result = await dispatch({
      action: 'commitAndPush', cwd: root, message: 'one-time fallback',
      identity: { name: '临时 作者', email: 'fallback@example.com' },
    })
    assert.equal(result.ok, true, result.error)
    assert.equal(result.committed, true)
    assert.match(result.short, /^[0-9a-f]{7,}$/)
    const fallbackAuthor = '临时 作者|fallback@example.com|临时 作者|fallback@example.com'
    assert.equal(git(root, 'log', '-1', '--format=%an|%ae|%cn|%ce'), fallbackAuthor)
    assert.equal(git(bare, 'log', '-1', '--format=%an|%ae|%cn|%ce', 'main'), fallbackAuthor)
    assert.notEqual(gitStatus(root, 'config', '--local', '--get', 'user.name'), 0)
    assert.notEqual(gitStatus(root, 'config', '--local', '--get', 'user.email'), 0)

    // Amending with a fallback changes the committer but never rewrites the original author.
    const oldHead = git(root, 'rev-parse', 'HEAD')
    await fs.writeFile(path.join(root, 'first.txt'), 'first, amended\n')
    git(root, 'add', 'first.txt')
    result = await dispatch({
      action: 'commit', cwd: root, message: 'amended with fallback', amend: true,
      identity: { name: '修订 提交者', email: 'committer@example.com' },
    })
    assert.equal(result.ok, true, result.error)
    assert.notEqual(git(root, 'rev-parse', 'HEAD'), oldHead)
    assert.equal(
      git(root, 'log', '-1', '--format=%an|%ae|%cn|%ce'),
      '临时 作者|fallback@example.com|修订 提交者|committer@example.com',
    )

    // Opting in saves both values only in this repository, and future commits inherit them.
    await fs.writeFile(path.join(root, 'second.txt'), 'second\n')
    git(root, 'add', 'second.txt')
    result = await dispatch({
      action: 'commit', cwd: root, message: 'saved repository identity',
      identity: { name: '仓库作者', email: 'repo-author@example.com', save: true },
    })
    assert.equal(result.ok, true, result.error)
    assert.equal(git(root, 'config', '--local', '--get', 'user.name'), '仓库作者')
    assert.equal(git(root, 'config', '--local', '--get', 'user.email'), 'repo-author@example.com')
    assert.equal(
      git(root, 'log', '-1', '--format=%an|%ae|%cn|%ce'),
      '仓库作者|repo-author@example.com|仓库作者|repo-author@example.com',
    )
    assert.deepEqual(await dispatch({ action: 'identity', cwd: root }), { ok: true, ready: true })

    await fs.writeFile(path.join(root, 'third.txt'), 'third\n')
    git(root, 'add', 'third.txt')
    result = await dispatch({ action: 'commit', cwd: root, message: 'inherits saved identity' })
    assert.equal(result.ok, true, result.error)
    assert.equal(
      git(root, 'log', '-1', '--format=%an|%ae|%cn|%ce'),
      '仓库作者|repo-author@example.com|仓库作者|repo-author@example.com',
    )
  } finally {
    for (const key of envKeys) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
    await fs.rm(base, { recursive: true, force: true })
  }
})
