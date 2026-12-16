import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { expect, it } from 'vitest'
import english from '../apps/web/src/en.json'
import french from '../apps/web/src/fr.json'

import japanese from '../apps/web/src/ja.json'

it('covers both source catalogs in Japanese', () => {
  const labels: Record<string, string> = japanese
  expect(Object.keys({ ...english, ...french }).filter((key) => !labels[key]?.trim())).toEqual([])
})

// A source label can be in either language. Check literal calls to the actual
// i18n import, including aliases, without treating unrelated t() calls as UI.
it('provides a translation for literal UI labels in the web and player clients', () => {
  const root = fileURLToPath(new URL('../apps/web/src/', import.meta.url))
  const missing = new Set<string>()
  let checked = 0
  for (const path of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(path)) continue
    const text = readFileSync(join(root, path), 'utf8')
    if (!text.includes('/i18n')) continue
    const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest)
    const imports = new Set<string>()
    for (const node of file.statements) {
      if (
        !ts.isImportDeclaration(node) ||
        !ts.isStringLiteral(node.moduleSpecifier) ||
        !node.moduleSpecifier.text.endsWith('/i18n')
      )
        continue
      const names = node.importClause?.namedBindings
      if (names && ts.isNamedImports(names)) {
        for (const entry of names.elements) {
          if ((entry.propertyName ?? entry.name).text === 'translate') imports.add(entry.name.text)
        }
      }
    }
    function visit(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        imports.has(node.expression.text) &&
        node.arguments.length === 1 &&
        ts.isStringLiteralLike(node.arguments[0])
      ) {
        const key = node.arguments[0].text
        checked++
        if (!Object.hasOwn(english, key) && !Object.hasOwn(french, key))
          missing.add(path + ' · ' + key)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
  }
  expect(checked).toBeGreaterThan(0)
  expect([...missing]).toEqual([])
})
