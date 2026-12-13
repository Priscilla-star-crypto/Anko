import { NextRequest, NextResponse } from "next/server";
import { verifyBearerRequest } from "@/lib/auth-server";
import { checkRateLimit, getClientIp } from "@/lib/security";
import { getOrCreateUser, getUserWorkspace } from "@/src/db/users";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`auth-session:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas seguidas. Aguarde alguns segundos." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json(
      { error: "Sessão inválida ou expirada. Faça login novamente." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  try {
    const email = typeof decoded.email === "string" ? decoded.email : "";
    const suggestedName =
      typeof decoded.name === "string" ? decoded.name : undefined;
    const user = await getOrCreateUser(decoded.uid, email, suggestedName);

    return NextResponse.json(
      {
        user: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          xp: user.xp,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("POST /api/auth/session error:", err);
    return NextResponse.json(
      { error: "Não foi possível confirmar sua conta no servidor." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}

export async function GET(req: NextRequest) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json(
      { error: "Não autenticado." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  try {
    const email = typeof decoded.email === "string" ? decoded.email : "";
    await getOrCreateUser(decoded.uid, email);
    const workspace = await getUserWorkspace(decoded.uid);
    if (!workspace) {
      return NextResponse.json(
        { error: "Conta não encontrada." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    return NextResponse.json(
      { user: workspace.user },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/auth/session error:", err);
    return NextResponse.json(
      { error: "Não foi possível verificar a sessão agora." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
