// Embed style.css into client.js so the shipped plugin needs no asset loader.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const css = await readFile(path.join(root, 'style.css'), 'utf8')
const clientPath = path.join(root, 'client.js')
const source = await readFile(clientPath, 'utf8')
const pattern = /\/\* <style:start> \*\/[\s\S]*?\/\* <style:end> \*\//
if (!pattern.test(source)) throw new Error('style markers missing in client.js')
const replacement = `/* <style:start> */\n    const STYLES = ${JSON.stringify(css)}\n    /* <style:end> */`
await writeFile(clientPath, source.replace(pattern, replacement))
console.log(`Embedded ${css.length} CSS characters into client.js`)
