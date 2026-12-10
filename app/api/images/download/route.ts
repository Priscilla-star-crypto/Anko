import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  parseSafeUnsplashDownloadLocation,
} from "@/lib/security";

const MAX_BODY_BYTES = 4096;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`download:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas solicitações seguidas." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  const envKey = process.env.UNSPLASH_ACCESS_KEY?.trim() || "";
  if (!envKey || envKey === "MY_UNSPLASH_ACCESS_KEY") {
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const contentType = req.headers.get("content-type")?.toLowerCase() || "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Formato inválido." },
      { status: 415, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  try {
    const rawBody = await req.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Conteúdo muito grande." },
        { status: 413, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const body = JSON.parse(rawBody) as { downloadLocation?: unknown };
    const rawUrl = typeof body?.downloadLocation === "string" ? body.downloadLocation : "";
    if (!rawUrl) {
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const safeEndpoint = parseSafeUnsplashDownloadLocation(rawUrl);
    if (!safeEndpoint) {
      return NextResponse.json(
        { error: "URL inválida." },
        { status: 400, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    await fetch(safeEndpoint, {
      method: "GET",
      headers: {
        Authorization: `Client-ID ${envKey}`,
      },
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Solicitação inválida." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
