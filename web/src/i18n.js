import Vue from 'vue'
import { createInstance } from 'i18next'
import messages from './lang'

// The host merges its toolbar labels after creating the editor. Observe the
// bundled resources so existing Vue 2 views also react to those replacements.
const resources = Vue.observable(
  Object.fromEntries(
    Object.entries(messages).map(([locale, translation]) => [
      locale,
      { translation }
    ])
  )
)
const translator = createInstance()
translator.init({
  resources,
  lng: 'zh',
  fallbackLng: 'zh',
  initAsync: false
})

const i18n = Vue.observable({
  locale: 'zh',
  mergeLocaleMessage(locale, labels) {
    translator.addResourceBundle(locale, 'translation', labels, true, true)
  }
})

Vue.prototype.$i18n = i18n
Vue.prototype.$t = key => translator.t(key, { lng: i18n.locale })

export default i18n
