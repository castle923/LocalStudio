'use strict'

// An explicitly controlled scene should render the same frame on every host.
function contentMotion(query) {
  return query.replace(/\(\s*prefers-reduced-motion\s*:\s*(reduce|no-preference)\s*\)/gi,
    (_, preference) => preference.toLowerCase() === 'reduce' ? '(width < 0px)' : '(width >= 0px)')
}
module.exports = {contentMotion}
