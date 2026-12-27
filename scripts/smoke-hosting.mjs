import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { get as httpGet } from 'node:http'
import { get as httpsGet } from 'node:https'
import { text } from 'node:stream/consumers'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

function startWorker(t) {
  const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))
  const worker = spawn(
    process.execPath,
    [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', '0', '--inspector-port', '0'],
    {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  const closed = new Promise((resolve) => worker.once('close', resolve))
  t.after(async () => {
    worker.kill()
    await closed
  })

  return new Promise((resolve, reject) => {
    let output = ''
    const timeout = setTimeout(() => reject(new Error(`Wrangler did not start:\n${output}`)), 30_000)
    function read(chunk) {
      output += chunk
      const origin = output.match(/Ready on (http:\/\/127\.0\.0\.1:\d+)/)?.[1]
      if (origin) {
        clearTimeout(timeout)
        worker.stdout.off('data', read)
        worker.stderr.off('data', read)
        resolve(origin)
      }
    }

    worker.stdout.setEncoding('utf8').on('data', read)
    worker.stderr.setEncoding('utf8').on('data', read)
    worker.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    worker.once('close', (code, signal) => {
      clearTimeout(timeout)
      reject(new Error(`Wrangler exited (${code ?? signal}):\n${output}`))
    })
  })
}

test('Workers Static Assets serves Bob’s Calta', async (t) => {
  const origin = new URL(process.env.SMOKE_TEST_ORIGIN || await startWorker(t))
  const request = origin.protocol === 'https:' ? httpsGet : httpGet
  const get = (path, options) => new Promise((resolve, reject) => {
    request(new URL(path, origin), { signal: AbortSignal.timeout(15_000), ...options }, resolve)
      .once('error', reject)
  })

  const navigation = { headers: { 'Sec-Fetch-Mode': 'navigate' } }
  const home = await get('/', navigation)
  assert.equal(home.statusCode, 200)
  assert.match(home.headers['content-type'], /^text\/html\b/)
  const shell = await text(home)
  assert.match(shell, /<html lang="zh-Hant">/)
  assert.match(shell, /<div id="root"><\/div>/)

  await t.test('serves deep links in place', async () => {
    for (const path of [
      '/symbols',
      '/symbols/?source=smoke',
      '/program/trigonometry#simulator',
      '/program/trigonometry/?source=smoke#analysis-1',
    ]) {
      const response = await get(path, navigation)
      assert.equal(response.statusCode, 200, path)
      assert.match(response.headers['content-type'], /^text\/html\b/)
      assert.equal(await text(response), shell, path)
    }
  })

  await t.test('serves hashed JavaScript and CSS with immutable caching', async () => {
    for (const [reference, contentType] of [
      [/\bsrc="(\/assets\/[^"/]+-[\w-]+\.js)"/, /javascript/],
      [/\bhref="(\/assets\/[^"/]+-[\w-]+\.css)"/, /^text\/css\b/],
    ]) {
      const asset = shell.match(reference)?.[1]
      assert.ok(asset, `Missing asset matching ${reference}`)
      const response = await get(asset, { method: 'HEAD' })
      response.resume()
      assert.equal(response.statusCode, 200, asset)
      assert.match(response.headers['content-type'], contentType)
      assert.equal(response.headers['cache-control'], 'public, max-age=31536000, immutable')
    }
  })

  await t.test('serves the public favicon and manifest', async () => {
    for (const [path, contentType] of [
      ['/favicon-32.png', /^image\/png\b/],
      ['/manifest.json', /^(application\/json|application\/manifest\+json)\b/],
    ]) {
      const response = await get(path, { method: 'HEAD' })
      response.resume()
      assert.equal(response.statusCode, 200, path)
      assert.match(response.headers['content-type'], contentType)
    }
  })

  await t.test('returns 404 for missing JavaScript, including direct navigation', async () => {
    for (const options of [undefined, navigation]) {
      const response = await get('/assets/smoke-test-missing.js', options)
      response.resume()
      assert.equal(response.statusCode, 404)
    }
  })
})
