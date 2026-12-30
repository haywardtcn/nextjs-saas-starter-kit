import { beforeEach, describe, expect, it, vi } from "vitest"

const handler = vi.fn(async (request: Request) => {
  void request
  return new Response("ok")
})
vi.mock("@/auth", () => ({ auth: { handler } }))

const { GET, POST } = await import("./route")

/**
 * What a production build hands to a route: not a Request but a proxy of one.
 * It passes `instanceof`, and `new Request(proxy)` throws on it. In development
 * the request is a plain one, so only a build showed that every link in an
 * email, and every return from Google, ended on a 500.
 */
const asInProduction = (request: Request) =>
  new Proxy(request, {
    get(target, key) {
      const value = Reflect.get(target, key, target)
      return typeof value === "function" ? value.bind(target) : value
    },
  })

const received = () => handler.mock.calls[0][0]

beforeEach(() => handler.mockClear())

describe("/api/auth", () => {
  it("passes on a GET as a production build delivers it", async () => {
    const url = "http://localhost/api/auth/verify-email?token=t"
    const response = await GET(asInProduction(new Request(url, { headers: { cookie: "a=1" } })))

    expect(response.status).toBe(200)
    expect(received().url).toBe(url)
    expect(received().headers.get("cookie")).toBe("a=1")
  })

  it("passes on a POST with its body", async () => {
    const request = new Request("http://localhost/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "a@example.com" }),
    })
    await POST(asInProduction(request))

    expect(received().method).toBe("POST")
    await expect(received().json()).resolves.toEqual({ email: "a@example.com" })
  })
})
