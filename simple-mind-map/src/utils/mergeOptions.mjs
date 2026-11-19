import deepmerge from 'deepmerge'

// Native option arrays merge by index and retain unique primitive defaults.
// Keep that behavior when using current deepmerge, whose default is concatenation.
const mergeArrays = (target, source, options) => {
  const destination = target.slice()
  source.forEach((value, index) => {
    if (typeof destination[index] === 'undefined') {
      destination[index] = value
    } else if (options.isMergeableObject(value)) {
      destination[index] = deepmerge(target[index], value, options)
    } else if (target.indexOf(value) === -1) {
      destination.push(value)
    }
  })
  return destination
}

// Keep canvas elements and other browser objects intact when merging options.
const isMergeableObject = value => {
  if (!value || typeof value !== 'object') return false
  if (Array.isArray(value)) return true
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const defaults = { clone: false, arrayMerge: mergeArrays, isMergeableObject }

const mergeOptions = (target, source, options = {}) =>
  deepmerge(target, source, { ...defaults, ...options })

mergeOptions.all = (sources, options = {}) =>
  deepmerge.all(sources, { ...defaults, ...options })

export default mergeOptions
