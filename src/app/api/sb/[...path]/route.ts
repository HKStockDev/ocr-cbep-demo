import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

async function proxy(req: NextRequest, pathParts: string[]) {
  const targetPath = pathParts.join("/");
  const url = new URL(req.url);
  const target = `${SUPABASE_URL}/${targetPath}${url.search}`;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (["host", "connection", "content-length", "accept-encoding"].includes(k)) return;
    headers.set(key, value);
  });

  headers.set("apikey", SERVICE_KEY);

  const auth = headers.get("authorization") || "";
  const bearer = auth.replace(/^Bearer\s+/i, "");
  // Replace invalid anon/placeholder keys; keep real user access tokens
  if (
    !bearer ||
    bearer === ANON_KEY ||
    bearer === "proxy-key" ||
    bearer === SERVICE_KEY
  ) {
    headers.set("authorization", `Bearer ${SERVICE_KEY}`);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = Buffer.from(await req.arrayBuffer());
  }

  const upstream = await fetch(target, init);
  const outHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (["content-encoding", "transfer-encoding", "content-length"].includes(k)) return;
    outHeaders.set(key, value);
  });

  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
export async function POST(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
export async function PUT(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
export async function PATCH(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
export async function DELETE(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
export async function OPTIONS(req: NextRequest, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
