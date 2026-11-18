import createDOMPurify from 'dompurify'

// Quill 2.0.3 interpolates formula/video values into semantic HTML. Use native
// format and Clipboard extensions so copy/cut retain their text and deletion APIs.
export function registerSafeQuillClipboard(Quill) {
  const Clipboard = Quill.import('modules/clipboard')
  const Formula = Quill.import('formats/formula')
  const Video = Quill.import('formats/video')
  const purifier = createDOMPurify(window)

  class SafeFormula extends Formula {
    html() {
      const span = this.domNode.ownerDocument.createElement('span')
      span.textContent = this.value().formula
      return span.outerHTML
    }
  }

  class SafeVideo extends Video {
    html() {
      const link = this.domNode.ownerDocument.createElement('a')
      const { video } = this.value()
      link.setAttribute('href', video)
      link.textContent = video
      return link.outerHTML
    }
  }

  class SafeClipboard extends Clipboard {
    onCopy(range, isCut) {
      const copied = super.onCopy(range, isCut)
      return { ...copied, html: purifier.sanitize(copied.html) }
    }
  }

  Quill.register(
    {
      'formats/formula': SafeFormula,
      'formats/video': SafeVideo,
      'modules/clipboard': SafeClipboard
    },
    true
  )
}
