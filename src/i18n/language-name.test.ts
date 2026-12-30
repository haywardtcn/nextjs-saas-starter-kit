import { describe, expect, it } from "vitest"
import { languageName } from "./language-name"

describe("languageName", () => {
  it("writes each language in itself, with a capital", () => {
    expect(languageName("en")).toBe("English")
    expect(languageName("it")).toBe("Italiano")
  })

  it("names Chinese after its script, not after a territory", () => {
    expect(languageName("zh-HK")).toBe("繁體中文")
    expect(languageName("zh-CN")).toBe("简体中文")
  })
})
