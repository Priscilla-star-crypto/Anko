import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const envKey = process.env.UNSPLASH_ACCESS_KEY?.trim() || "";
  if (!envKey || envKey === "MY_UNSPLASH_ACCESS_KEY") {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = (await req.json()) as { downloadLocation?: unknown };
    const rawUrl = typeof body?.downloadLocation === "string" ? body.downloadLocation : "";
    if (!rawUrl) {
      return NextResponse.json({ ok: true });
    }

    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" || parsed.hostname !== "api.unsplash.com") {
      return NextResponse.json({ error: "URL inválida." }, { status: 400 });
    }

    await fetch(parsed.toString(), {
      method: "GET",
      headers: {
        Authorization: `Client-ID ${envKey}`,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
