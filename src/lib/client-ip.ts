import { isIP } from "node:net"

/**
 * How many proxies you run between the internet and the app. One is right for
 * Vercel and for a single nginx, Caddy or load balancer. Zero means the app
 * answers the internet directly, so no forwarding header can be believed.
 */
export function trustedProxyCount(source: Record<string, string | undefined> = process.env): number {
  const value = source.TRUSTED_PROXY_COUNT
  return value && /^\d+$/.test(value) ? Number(value) : 1
}

/**
 * The address of the caller, or null when there is none to believe.
 *
 * Each proxy adds the address it saw at the END of `x-forwarded-for`, so what
 * is on the left is whatever the client chose to send. Reading the first entry,
 * as the kit did, let anybody get a fresh rate limit by inventing one. Counting
 * from the right by the number of proxies you run gives the entry your own
 * outermost proxy wrote.
 */
export function clientIp(headers: Headers, proxies = trustedProxyCount()): string | null {
  if (proxies === 0) return null
  const chain = (headers.get("x-forwarded-for") ?? headers.get("x-real-ip") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  const ip = chain[Math.max(0, chain.length - proxies)]
  return ip && isIP(ip) ? ip : null
}

/**
 * What to count an address under. An IPv6 customer is handed a whole /64, that
 * is more addresses than anybody could count one by one, so the /64 is the unit.
 */
export function ipBucket(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  if (mapped) return mapped[1]
  if (!ip.includes(":")) return ip
  const [left, right] = ip.toLowerCase().split("::")
  const head = left ? left.split(":") : []
  const tail = right ? right.split(":") : []
  const zeros = right === undefined ? [] : Array(Math.max(0, 8 - head.length - tail.length)).fill("0")
  const groups = [...head, ...zeros, ...tail].slice(0, 4)
  return `${groups.map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`
}
