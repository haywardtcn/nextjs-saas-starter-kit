import { auth } from "@/auth"
import { clientIp } from "@/lib/client-ip"

// The folder name is part of the contract: Better Auth serves every one of its
// routes under /api/auth, so the catch-all has to catch all of them. It used to
// be [...nextauth]; the rename is the one file move this upgrade needs.
//
// The library believes `x-forwarded-for` only when it holds a single address,
// and otherwise counts every visitor in one bucket. So it is handed the one
// address the rest of the kit uses, which is never the one the client wrote.
function handler(request: Request) {
  const headers = new Headers(request.headers)
  const ip = clientIp(request.headers)
  if (ip) headers.set("x-forwarded-for", ip)
  else headers.delete("x-forwarded-for")
  // Copied field by field: a production build hands this function a proxy of the
  // request, and `new Request(request)` throws on one.
  const init: RequestInit & { duplex: "half" } = {
    method: request.method,
    headers,
    body: request.body,
    signal: request.signal,
    duplex: "half",
  }
  return auth.handler(new Request(request.url, init))
}

export { handler as GET, handler as POST }
