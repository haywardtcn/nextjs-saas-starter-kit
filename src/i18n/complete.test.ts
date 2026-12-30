import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { collapseMessages, type Messages } from "./collapse"
import { appLocales, defaultAppLocale, routing } from "./routing"

/**
 * An app language is a promise: the menu offers it for the whole product, the
 * dashboard and the emails included. A missing key falls back to English and
 * nothing fails, so half a translation looks finished until a customer finds
 * the other half.
 *
 * And a translated sentence can lose a `{plan}` or a `<terms>` on the way. The
 * page then shows no plan name, or throws, in that language only.
 */
function messages(locale: string): Map<string, unknown> {
  const file = path.join(process.cwd(), "src", "locales", `${locale}.json`)
  const tree = collapseMessages(JSON.parse(fs.readFileSync(file, "utf8")), false)
  const out = new Map<string, unknown>()
  const walk = (node: Messages, prefix: string) => {
    for (const [key, value] of Object.entries(node)) {
      const at = prefix ? `${prefix}.${key}` : key
      if (value && typeof value === "object" && !Array.isArray(value)) walk(value as Messages, at)
      else out.set(at, value)
    }
  }
  walk(tree, "")
  return out
}

/**
 * Every argument and tag a message uses, once each. `{count, plural, …}` counts
 * as `count`; the text of its cases, `{# results}`, is not an argument.
 */
function slots(text: string): string[] {
  const found = [...text.matchAll(/\{(\w+)\s*[,}]|<(\w+)>/g)].map((m) => (m[1] ? `{${m[1]}}` : `<${m[2]}>`))
  return [...new Set(found)].sort()
}

/** A list compares as its texts, in order. */
const texts = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(texts)
      : []

describe("app locales", () => {
  it("include the default, and are all served", () => {
    expect(defaultAppLocale).toBe(routing.defaultLocale)
    expect(appLocales).toContain(defaultAppLocale)
    for (const locale of appLocales) expect(routing.locales).toContain(locale)
  })

  const source = messages(defaultAppLocale)

  for (const locale of appLocales.filter((l) => l !== defaultAppLocale)) {
    const translated = messages(locale)

    it(`${locale} has every message`, () => {
      const missing = [...source.keys()].filter((key) => !translated.has(key))
      expect(missing, `missing from ${locale}.json:\n${missing.join("\n")}`).toEqual([])
    })

    it(`${locale} keeps every placeholder and tag`, () => {
      for (const [key, value] of source) {
        const from = texts(value)
        const to = texts(translated.get(key))
        expect(to.length, key).toBe(from.length)
        from.forEach((text, i) => expect(slots(to[i]), key).toEqual(slots(text)))
      }
    })
  }
})
