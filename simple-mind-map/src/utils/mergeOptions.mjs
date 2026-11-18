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

export default (target, source, options = {}) =>
  deepmerge(target, source, { clone: false, arrayMerge: mergeArrays, ...options })
