import type { NextRequest } from "next/server";
import http from "node:http";

// Development / no-Caddy setups: forward /grafana/* to Grafana, keeping the
// browser's Host header. Grafana's CSRF check compares the Origin of an
// authenticated request with its Host; Next's rewrite (and fetch) would send
// Host: localhost:3002 and Grafana would refuse with "origin not allowed".
// In production Caddy proxies /grafana directly and this route is not used.
const GRAFANA = new URL(process.env.GRAFANA_URL ?? "http://localhost:3002");
export const dynamic = "force-dynamic";

function proxy(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return ctx.params.then(({ path = [] }) => forward(req, `/${path.join("/")}${new URL(req.url).search}`));
}

function forward(req: NextRequest, path: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string | string[]> = {};
    req.headers.forEach((v, k) => {
      if (k !== "host" && k !== "accept-encoding" && k !== "connection" && k !== "content-length") headers[k] = v;
    });
    headers["host"] = req.headers.get("host") ?? new URL(req.url).host; // the public hostname, as the browser sent it
    headers["accept-encoding"] = "identity";
    const out = http.request(
      { hostname: GRAFANA.hostname, port: GRAFANA.port || 80, path: `/grafana${path}`, method: req.method, headers },
      (res) => {
        const resHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v == null || k === "transfer-encoding" || k === "connection" || k === "content-encoding" || k === "content-length") continue;
          if (Array.isArray(v)) v.forEach((x) => resHeaders.append(k, x));
          else resHeaders.set(k, v);
        }
        if (res.headers["content-type"]) resHeaders.set("content-type", res.headers["content-type"]);
        resolve(new Response(toStream(res), { status: res.statusCode ?? 502, headers: resHeaders }));
      },
    );
    out.on("error", reject);
    if (req.method === "GET" || req.method === "HEAD") out.end();
    else if (req.body) {
      const reader = req.body.getReader();
      const pump = (): void => {
        reader.read().then(({ done, value }) => {
          if (done) out.end();
          else {
            out.write(value);
            pump();
          }
        }, reject);
      };
      pump();
    } else out.end();
  });
}

function toStream(source: AsyncIterable<Uint8Array>): ReadableStream<Uint8Array> {
  const it: AsyncIterator<Uint8Array> = source[Symbol.asyncIterator]();
  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await it.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
  });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE, proxy as HEAD, proxy as OPTIONS };
