'use strict'
const {readFileSync} = require('node:fs')
const {join} = require('node:path')

let fonts
function fontCSS() {
  if (!fonts) {
    const license = readFileSync(join(__dirname, '../licenses/showcase-fonts.txt'), 'utf8')
    const faces = readFileSync(join(__dirname, 'showcase/faces.css'), 'utf8')
    fonts = '/* ' + license + ' */\n' + faces
  }
  return fonts
}

module.exports = {fontCSS}
