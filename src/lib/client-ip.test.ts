import { describe, expect, it } from "vitest"
import { clientIp, ipBucket, trustedProxyCount } from "./client-ip"

const from = (xff?: string, extra: Record<string, string> = {}) =>
  new Headers({ ...(xff && { "x-forwarded-for": xff }), ...extra })

describe("clientIp", () => {
  it("reads the one address a single proxy sets", () => {
    expect(clientIp(from("203.0.113.7"), 1)).toBe("203.0.113.7")
  })

  // The bypass: a client that sends its own header, a new value every time.
  it("ignores what the client wrote in front of the proxy's entry", () => {
    expect(clientIp(from("1.1.1.1, 2.2.2.2, 203.0.113.7"), 1)).toBe("203.0.113.7")
  })

  it("looks further left when there are more proxies", () => {
    expect(clientIp(from("9.9.9.9, 203.0.113.7, 10.0.0.1"), 2)).toBe("203.0.113.7")
  })

  it("believes no header when there is no proxy", () => {
    expect(clientIp(from("203.0.113.7"), 0)).toBeNull()
  })

  it("falls back to x-real-ip, and to null for nothing or nonsense", () => {
    expect(clientIp(from(undefined, { "x-real-ip": "203.0.113.7" }), 1)).toBe("203.0.113.7")
    expect(clientIp(from(), 1)).toBeNull()
    expect(clientIp(from("not-an-ip"), 1)).toBeNull()
  })
})

describe("ipBucket", () => {
  it("counts one IPv6 network as one caller", () => {
    expect(ipBucket("2001:db8:1:2:aaaa::1")).toBe(ipBucket("2001:0DB8:1:2:bbbb:0:0:9"))
    expect(ipBucket("2001:db8:1:2::1")).not.toBe(ipBucket("2001:db8:1:3::1"))
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0::/64")
  })

  it("leaves IPv4 alone, also when written as IPv6", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7")
    expect(ipBucket("::ffff:203.0.113.7")).toBe("203.0.113.7")
  })
})

describe("trustedProxyCount", () => {
  it("is one unless a number says otherwise", () => {
    expect(trustedProxyCount({})).toBe(1)
    expect(trustedProxyCount({ TRUSTED_PROXY_COUNT: "0" })).toBe(0)
    expect(trustedProxyCount({ TRUSTED_PROXY_COUNT: "two" })).toBe(1)
  })
})
