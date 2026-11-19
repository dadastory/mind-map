import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import mergeOptions from '../src/utils/mergeOptions.mjs'

test('native option arrays retain index merging and unique default entries', () => {
  const defaults = { values: [{ font: 'native', size: 16 }, 'keep', 7] }
  assert.deepEqual(mergeOptions(defaults, { values: [{ size: 20 }, 'keep', 8] }), {
    values: [{ font: 'native', size: 20 }, 'keep', 7, 8]
  })
  assert.equal(defaults.values[0].size, 16)
})

test('native option values retain identity and theme arrays can replace defaults', () => {
  const nodes = [{ id: 'node' }]
  assert.equal(mergeOptions({}, { nodes }).nodes, nodes)
  assert.deepEqual(mergeOptions({ values: [1] }, { values: [2] }, {
    arrayMerge: (_target, source) => source
  }), { values: [2] })
})

test('native container elements retain their identity when merged over the default', () => {
  const { window } = new JSDOM('<div id="canvas"></div>')
  try {
    const el = window.document.getElementById('canvas')
    const options = mergeOptions({ el: null }, { el })
    assert.equal(options.el, el)
    assert.equal(typeof options.el.getBoundingClientRect, 'function')
  } finally {
    window.close()
  }
})

test('merging defaults, current options and overrides retains the native canvas', () => {
  const { window } = new JSDOM('<div id="canvas"></div>')
  try {
    const el = window.document.getElementById('canvas')
    const options = mergeOptions.all([
      { el: null, values: [{ size: 16 }] },
      { el, values: [{ size: 24 }] },
      { values: [{ font: 'native' }] }
    ])
    assert.equal(options.el, el)
    assert.deepEqual(options.values, [{ size: 24, font: 'native' }])
  } finally {
    window.close()
  }
})

test('untrusted option objects cannot overwrite an inherited property', () => {
  const actual = mergeOptions({}, JSON.parse('{"__proto__":{"polluted":true}}'))
  assert.equal({}.polluted, undefined)
  assert.equal(Object.hasOwn(actual, '__proto__'), false)
})
