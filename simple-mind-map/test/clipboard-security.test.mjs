import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://mindmap.example.invalid/'
})
for (const name of [
  'window',
  'document',
  'Node',
  'Element',
  'HTMLElement',
  'Text',
  'DOMParser',
  'MutationObserver',
  'navigator',
  'Range'
]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: name === 'window' ? dom.window : dom.window[name]
  })
}
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
dom.window.Range.prototype.getBoundingClientRect = () =>
  new dom.window.DOMRect()
dom.window.Range.prototype.getClientRects = () => []
dom.window.katex = await import('katex')
const { default: Quill } = await import('quill')
const NativeFormula = Quill.import('formats/formula')
const { registerSafeQuillClipboard } =
  await import('../src/utils/safeQuillClipboard.mjs')
registerSafeQuillClipboard(Quill)
after(() => dom.window.close())

function createEditor() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return new Quill(container, {
    modules: { toolbar: false },
    formats: ['bold', 'italic', 'formula', 'video']
  })
}

function captureClipboard(quill, type) {
  quill.setSelection(0, quill.getLength() - 1, Quill.sources.SILENT)
  const data = new Map()
  const event = new dom.window.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { setData: (mime, value) => data.set(mime, value) }
  })
  quill.root.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  assert.equal(typeof data.get('text/plain'), 'string')
  assert.equal(typeof data.get('text/html'), 'string')
  return data
}

for (const type of ['copy', 'cut']) {
  test(`native ${type} still sanitizes after a plugin restores the original formula format`, () => {
    const currentFormula = Quill.import('formats/formula')
    Quill.register('formats/formula', NativeFormula, true)
    const quill = createEditor()
    try {
      quill.insertEmbed(0, 'formula', '<img src=x onerror="alert(1)">')
      const raw = new dom.window.DOMParser().parseFromString(
        quill.getSemanticHTML(),
        'text/html'
      )
      assert.equal(raw.querySelectorAll('[onerror]').length, 1)
      const data = captureClipboard(quill, type)
      const html = new dom.window.DOMParser().parseFromString(
        data.get('text/html'),
        'text/html'
      )
      assert.equal(
        html.querySelectorAll('script, [onerror], [onload]').length,
        0
      )
      if (type === 'cut') assert.equal(quill.getLength(), 1)
    } finally {
      quill.container.remove()
      Quill.register('formats/formula', currentFormula, true)
    }
  })

  for (const [format, payload] of [
    ['formula', '<img src=x onerror="alert(1)">'],
    ['video', 'https://video.example.invalid/\"><img src=x onerror="alert(1)">']
  ]) {
    test(`native ${type} sanitizes ${format} HTML export before clipboard writes`, () => {
      const quill = createEditor()
      quill.insertEmbed(0, format, payload)
      const text = quill.getText(0, quill.getLength() - 1)
      const data = captureClipboard(quill, type)
      assert.equal(data.get('text/plain'), text)
      const html = new dom.window.DOMParser().parseFromString(
        data.get('text/html'),
        'text/html'
      )
      assert.equal(
        html.querySelectorAll('script, [onerror], [onload]').length,
        0
      )
      if (type === 'cut') assert.equal(quill.getLength(), 1)
      else assert.equal(quill.getContents().ops[0].insert[format], payload)
      quill.container.remove()
    })
  }

  test(`native ${type} retains quoted and angle characters in legitimate video URLs`, () => {
    const quill = createEditor()
    const video =
      'https://video.example.invalid/watch?title="quoted"&term=<topic>'
    quill.insertEmbed(0, 'video', video)
    const text = quill.getText(0, quill.getLength() - 1)
    const data = captureClipboard(quill, type)
    const html = new dom.window.DOMParser().parseFromString(
      data.get('text/html'),
      'text/html'
    )
    assert.equal(data.get('text/plain'), text)
    assert.equal(html.querySelector('a').getAttribute('href'), video)
    assert.ok(html.body.textContent.includes(video))
    if (type === 'cut') assert.equal(quill.getLength(), 1)
    else assert.equal(quill.getContents().ops[0].insert.video, video)
    quill.container.remove()
  })

  for (const video of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>'
  ]) {
    test(`native ${type} retains protocol rejection for ${video.split(':')[0]} video URLs`, () => {
      const quill = createEditor()
      quill.insertEmbed(0, 'video', video)
      assert.equal(quill.getContents().ops[0].insert.video, 'about:blank')
      const data = captureClipboard(quill, type)
      const html = new dom.window.DOMParser().parseFromString(
        data.get('text/html'),
        'text/html'
      )
      assert.equal(
        html.querySelectorAll('script, [onerror], [onload]').length,
        0
      )
      for (const link of html.querySelectorAll('a[href]')) {
        assert.ok(!/^(?:javascript|data):/i.test(link.getAttribute('href')))
      }
      if (type === 'cut') assert.equal(quill.getLength(), 1)
      quill.container.remove()
    })
  }

  test(`native ${type} retains complete formulas with quotes and angle characters`, () => {
    const quill = createEditor()
    const formula = String.raw`x<y>z \text{"quoted"} & a`
    quill.insertEmbed(0, 'formula', formula)
    const data = captureClipboard(quill, type)
    const html = new dom.window.DOMParser().parseFromString(
      data.get('text/html'),
      'text/html'
    )
    assert.equal(html.querySelector('span').textContent, formula)
    if (type === 'cut') assert.equal(quill.getLength(), 1)
    else assert.equal(quill.getContents().ops[0].insert.formula, formula)
    quill.container.remove()
  })

  test(`native ${type} retains normal rich text, formula and video output`, () => {
    const quill = createEditor()
    quill.insertText(0, 'formatted ', { bold: true })
    quill.insertEmbed(10, 'formula', 'a^2+b^2')
    quill.insertEmbed(11, 'video', 'https://video.example.invalid/watch?id=7')
    const text = quill.getText(0, quill.getLength() - 1)
    const contents = quill.getContents()
    const data = captureClipboard(quill, type)
    assert.equal(data.get('text/plain'), text)
    const html = new dom.window.DOMParser().parseFromString(
      data.get('text/html'),
      'text/html'
    )
    assert.equal(html.querySelector('strong').textContent, 'formatted\u00a0')
    assert.ok(html.body.textContent.includes('a^2+b^2'))
    assert.equal(
      html.querySelector('a').href,
      'https://video.example.invalid/watch?id=7'
    )
    if (type === 'cut') assert.equal(quill.getLength(), 1)
    else assert.deepEqual(quill.getContents(), contents)
    quill.container.remove()
  })
}
