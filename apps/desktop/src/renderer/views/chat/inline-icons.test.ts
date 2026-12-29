import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { brandNames, inlineIcon, linkBrand, splitIcons, symbolNames, withoutIcons } from './inline-icons.ts'
import { parseInline, plainMarkdown } from './markdown-inline.ts'
import { messagePreview } from '../../lib/message-preview.ts'

test('every logo has its file, every file its logo, and none loads or runs anything', () => {
  const folder = new URL('../../assets/brands/', import.meta.url)
  assert.deepEqual(readdirSync(folder).map((file) => file.replace('.svg', '')).sort(), [...brandNames].sort())
  for (const name of brandNames) assert.doesNotMatch(readFileSync(new URL(`${name}.svg`, folder), 'utf8').replace('http://www.w3.org/2000/svg', ''), /https?:|<script|<foreignObject|\son\w+=/i, name)
})

test('every symbol is one the app exports', () => {
  const exported: string[] = JSON.parse(readFileSync(new URL('../../components/symbols.json', import.meta.url), 'utf8'))
  for (const name of symbolNames) assert.ok(exported.includes(name), name)
})

test('an icon by its name; any other word between colons stays text', () => {
  assert.deepEqual(parseInline(':clickup: Task :nope: 10:30:45'), [{ kind: 'icon', name: 'clickup' }, ' Task :nope: 10:30:45'])
  assert.deepEqual(parseInline('`:slack:`'), [{ kind: 'code', text: ':slack:' }])
  assert.deepEqual(parseInline('a:slack:b'), ['a:slack:b'])
  assert.deepEqual(parseInline('[:slack: general](https://acme.slack.com/x)'), [{ kind: 'link', url: 'https://acme.slack.com/x', children: [{ kind: 'icon', name: 'slack' }, ' general'] }])
  assert.equal(inlineIcon('constructor'), null)
  assert.deepEqual(splitIcons('Add to :asana: now'), ['Add to ', 'asana', ' now'])
})

test('places that draw no icons drop them', () => {
  assert.equal(withoutIcons(':clickup: Add the comment'), 'Add the comment')
  assert.equal(plainMarkdown(':slack: Send to **#general**?'), 'Send to #general?')
  assert.equal(messagePreview(':slack: Send it?'), 'Send it?')
})

test('a link is marked by its own host, never by a look-alike', () => {
  assert.equal(linkBrand('https://app.clickup.com/t/1'), 'clickup')
  assert.equal(linkBrand('https://docs.google.com/document/d/1'), 'google-drive')
  for (const url of ['https://clickup.com.evil.example/', 'https://evilclickup.com/', 'https://evil.example/clickup.com', 'https://clickup.com@evil.example/', 'mailto:a@clickup.com', 'nope']) assert.equal(linkBrand(url), null, url)
})
