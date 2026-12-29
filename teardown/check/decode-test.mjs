import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {decode} from '../src/decode.js'

const packed = await readFile(new URL('./packed.bin', import.meta.url))
const url = './assets/teardown/model.82cf.deflate'
const original = globalThis.fetch
const offline = []
const {groups} = await decode(packed.toString('base64'), f => offline.push(f))
assert.deepEqual(offline, [0, .8, .9, 1])
assert.ok(Object.keys(groups).length)

try {
  for (const [headers, bytes] of [
    [{'content-length': packed.length}, undefined],
    [{}, packed.length],
    [{'content-length': 12, 'content-encoding': 'gzip'}, packed.length],
  ]) {
    const progress = []
    let end = 0
    globalThis.fetch = async path => {
      assert.equal(path, url)
      return new Response(new ReadableStream({
        pull(controller) {
          if (end === packed.length) return controller.close()
          const first = end
          end = Math.min(end + Math.ceil(packed.length / 4), packed.length)
          controller.enqueue(packed.subarray(first, end))
        },
      }), {headers})
    }
    const online = await decode({url, bytes}, f => {
      if (progress.length === 1) assert.ok(end < packed.length, 'First progress must precede EOF')
      progress.push(f)
    })
    assert.deepEqual(Object.keys(online.groups), Object.keys(groups))
    assert.equal(progress[0], 0)
    assert.ok(Math.abs(progress[1] - .2) < .01)
    assert.equal(progress.at(-1), 1)
    assert.ok(progress.every((f, i) => !i || f > progress[i - 1]))
  }
  globalThis.fetch = async () => ({ok:true, arrayBuffer:async () => packed})
  assert.deepEqual(Object.keys((await decode({url})).groups), Object.keys(groups))
  globalThis.fetch = async () => new Response(null, {status:404})
  const failed = []
  await assert.rejects(decode({url}, f => failed.push(f)), /404/)
  assert.deepEqual(failed, [0])
} finally {
  globalThis.fetch = original
}
console.log('Offline and streamed models match. Verified progress with and without Content-Length.')
