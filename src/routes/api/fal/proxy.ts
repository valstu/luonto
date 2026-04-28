import { createFileRoute } from "@tanstack/react-router"

const TARGET_URL_HEADER = "x-fal-target-url"
const KEY_HEADER = "x-fal-key"

const ALLOWED_HOSTS = new Set([
  "fal.run",
  "queue.fal.run",
  "rest.fal.ai",
])

function isAllowedTarget(targetUrl: string): boolean {
  let url: URL
  try {
    url = new URL(targetUrl)
  } catch {
    return false
  }
  if (url.protocol !== "https:") return false
  if (ALLOWED_HOSTS.has(url.host)) return true
  if (url.host.endsWith(".fal.run")) return true
  if (url.host.endsWith(".fal.ai")) return true
  return false
}

async function handle(request: Request): Promise<Response> {
  const targetUrl = request.headers.get(TARGET_URL_HEADER)
  if (!targetUrl || !isAllowedTarget(targetUrl)) {
    return new Response("Invalid target URL", { status: 400 })
  }

  const apiKey = request.headers.get(KEY_HEADER)
  if (!apiKey) {
    return new Response("Missing fal API key", { status: 401 })
  }

  const forwardedHeaders: Record<string, string> = {
    Authorization: `Key ${apiKey}`,
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-fal-client-proxy": "luonto/0.1",
  }
  request.headers.forEach((value, key) => {
    if (key.toLowerCase().startsWith("x-fal-") && key.toLowerCase() !== KEY_HEADER && key.toLowerCase() !== TARGET_URL_HEADER) {
      forwardedHeaders[key] = value
    }
  })

  const method = request.method.toUpperCase()
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer()

  const upstream = await fetch(targetUrl, {
    method,
    headers: forwardedHeaders,
    body,
  })

  const responseHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase()
    if (k === "content-length" || k === "content-encoding" || k === "transfer-encoding") return
    responseHeaders.set(key, value)
  })

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
}

export const Route = createFileRoute("/api/fal/proxy")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) => handle(request),
      POST: ({ request }: { request: Request }) => handle(request),
      PUT: ({ request }: { request: Request }) => handle(request),
      DELETE: ({ request }: { request: Request }) => handle(request),
    },
  },
})
