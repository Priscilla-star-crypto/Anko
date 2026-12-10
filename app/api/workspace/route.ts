import { NextRequest, NextResponse } from "next/server";
import { verifyBearerRequest } from "@/lib/auth-server";
import { checkRateLimit, getClientIp } from "@/lib/security";
import {
  getOrCreateUser,
  getUserWorkspace,
  syncUserWorkspace,
  type SyncCardInput,
  type SyncDeckInput,
  type SyncProfileInput,
} from "@/src/db/users";

const MAX_SYNC_BODY_BYTES = 5 * 1024 * 1024;
const MAX_DECKS = 100;
const MAX_CARDS = 5000;
const ALLOWED_BANNER_PRESETS = new Set([
  "ocean",
  "emerald",
  "sunset",
  "slate",
  "violet",
  "terracotta",
]);

function hasForbiddenKeys(obj: Record<string, unknown>): boolean {
  return (
    Object.prototype.hasOwnProperty.call(obj, "__proto__") ||
    Object.prototype.hasOwnProperty.call(obj, "constructor") ||
    Object.prototype.hasOwnProperty.call(obj, "prototype")
  );
}

function sanitizeHttpsOnly(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return "";
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port
    ) {
      return parsed.toString();
    }
  } catch {
    // ignore
  }
  return "";
}

function sanitizeProfileMediaUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (
    trimmed.length <= 1_500_000 &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return sanitizeHttpsOnly(trimmed);
}

function sanitizeId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

function sanitizeProfilePayload(raw: unknown): SyncProfileInput {
  const defaults: SyncProfileInput = {
    name: "Estudante",
    avatarUrl: "",
    avatarCropJson: '{"x":0,"y":0,"zoom":1}',
    bannerUrl: "",
    bannerPreset: "ocean",
    xp: 0,
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const obj = raw as Record<string, unknown>;
  if (hasForbiddenKeys(obj)) return defaults;

  const name =
    typeof obj.name === "string" && obj.name.trim()
      ? obj.name.trim().slice(0, 40)
      : defaults.name;
  const avatarUrl = sanitizeProfileMediaUrl(obj.avatarUrl);
  const bannerUrl = sanitizeProfileMediaUrl(obj.bannerUrl);
  const bannerPreset =
    typeof obj.bannerPreset === "string" &&
    ALLOWED_BANNER_PRESETS.has(obj.bannerPreset)
      ? obj.bannerPreset
      : "ocean";
  const xp =
    typeof obj.xp === "number" && Number.isFinite(obj.xp) && obj.xp >= 0
      ? Math.min(10_000_000, Math.floor(obj.xp))
      : 0;

  let cropObj = { x: 0, y: 0, zoom: 1 };
  if (
    obj.avatarCrop &&
    typeof obj.avatarCrop === "object" &&
    !Array.isArray(obj.avatarCrop)
  ) {
    const rawCrop = obj.avatarCrop as Record<string, unknown>;
    cropObj = {
      x:
        typeof rawCrop.x === "number" && Number.isFinite(rawCrop.x)
          ? Math.max(-50, Math.min(50, Math.round(rawCrop.x)))
          : 0,
      y:
        typeof rawCrop.y === "number" && Number.isFinite(rawCrop.y)
          ? Math.max(-50, Math.min(50, Math.round(rawCrop.y)))
          : 0,
      zoom:
        typeof rawCrop.zoom === "number" && Number.isFinite(rawCrop.zoom)
          ? Math.max(1, Math.min(2.8, Number(rawCrop.zoom.toFixed(2))))
          : 1,
    };
  }

  return {
    name,
    avatarUrl,
    avatarCropJson: JSON.stringify(cropObj),
    bannerUrl,
    bannerPreset,
    xp,
  };
}

function sanitizeSrsJson(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const level =
    obj.level === "dificil" || obj.level === "bom" || obj.level === "otimo"
      ? obj.level
      : "novo";
  const intervalDays =
    typeof obj.intervalDays === "number" &&
    Number.isFinite(obj.intervalDays) &&
    obj.intervalDays >= 0
      ? Math.min(36500, obj.intervalDays)
      : 0;
  const ease =
    typeof obj.ease === "number" &&
    Number.isFinite(obj.ease) &&
    obj.ease >= 1.3
      ? Math.min(3.5, obj.ease)
      : 2.5;
  const reps =
    typeof obj.reps === "number" && Number.isFinite(obj.reps) && obj.reps >= 0
      ? Math.min(100000, Math.floor(obj.reps))
      : 0;
  const nextReviewAt =
    typeof obj.nextReviewAt === "number" &&
    Number.isFinite(obj.nextReviewAt) &&
    obj.nextReviewAt >= 0
      ? obj.nextReviewAt
      : 0;

  return JSON.stringify({
    level,
    intervalDays,
    ease,
    reps,
    nextReviewAt,
  });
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
    const suggestedName =
      typeof decoded.name === "string" ? decoded.name : undefined;
    await getOrCreateUser(decoded.uid, email, suggestedName);

    const workspace = await getUserWorkspace(decoded.uid);
    if (!workspace) {
      return NextResponse.json(
        { error: "Conta não encontrada." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    let parsedCrop = { x: 0, y: 0, zoom: 1 };
    try {
      parsedCrop = JSON.parse(workspace.user.avatarCropJson);
    } catch {
      parsedCrop = { x: 0, y: 0, zoom: 1 };
    }

    return NextResponse.json(
      {
        profile: {
          name: workspace.user.displayName,
          avatarUrl: workspace.user.avatarUrl,
          avatarCrop: parsedCrop,
          bannerUrl: workspace.user.bannerUrl,
          bannerPreset: workspace.user.bannerPreset,
          xp: workspace.user.xp,
        },
        decks: workspace.decks.map((d) => ({
          id: d.clientId,
          name: d.name,
          createdAt: d.cardCreatedAt,
        })),
        cards: workspace.cards.map((c) => {
          let srs: unknown = undefined;
          if (c.srsJson) {
            try {
              srs = JSON.parse(c.srsJson);
            } catch {
              srs = undefined;
            }
          }
          return {
            id: c.clientId,
            deckId: c.deckClientId,
            cardType: c.cardType === "text" ? "text" : "image",
            word: c.word,
            translation: c.translation ?? undefined,
            frontText: c.frontText ?? undefined,
            backText: c.backText ?? undefined,
            voiceLang: c.voiceLang ?? undefined,
            imageUrl: c.imageUrl ?? undefined,
            authorName: c.authorName ?? undefined,
            authorUrl: c.authorUrl ?? undefined,
            source: c.source ?? undefined,
            srs,
            createdAt: c.cardCreatedAt,
          };
        }),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Erro ao carregar seus dados da nuvem." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}

export async function PUT(req: NextRequest) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json(
      { error: "Não autenticado." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`workspace-put:${decoded.uid}:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas sincronizações seguidas. Aguarde alguns segundos." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "private, no-store",
        },
      }
    );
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
    if (rawBody.length > MAX_SYNC_BODY_BYTES) {
      return NextResponse.json(
        { error: "Tamanho dos dados excede o limite permitido." },
        { status: 413, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const parsed = JSON.parse(rawBody) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || hasForbiddenKeys(parsed)) {
      return NextResponse.json(
        { error: "Estrutura de dados inválida." },
        { status: 400, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const safeProfile = sanitizeProfilePayload(parsed.profile);

    const rawDecks = Array.isArray(parsed.decks) ? parsed.decks : [];
    const seenDeckIds = new Set<string>();
    const safeDecks: SyncDeckInput[] = [];
    for (const item of rawDecks.slice(0, MAX_DECKS)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const d = item as Record<string, unknown>;
      if (hasForbiddenKeys(d)) continue;
      const clientId = sanitizeId(d.id);
      const name = typeof d.name === "string" ? d.name.trim().slice(0, 40) : "";
      if (!clientId || !name || seenDeckIds.has(clientId)) continue;
      seenDeckIds.add(clientId);
      safeDecks.push({
        clientId,
        name,
        cardCreatedAt:
          typeof d.createdAt === "string" && d.createdAt.length <= 64
            ? d.createdAt
            : new Date().toISOString(),
      });
    }

    const rawCards = Array.isArray(parsed.cards) ? parsed.cards : [];
    const seenCardIds = new Set<string>();
    const safeCards: SyncCardInput[] = [];
    for (const item of rawCards.slice(0, MAX_CARDS)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const c = item as Record<string, unknown>;
      if (hasForbiddenKeys(c)) continue;
      const clientId = sanitizeId(c.id);
      if (!clientId || seenCardIds.has(clientId)) continue;

      const deckClientId = sanitizeId(c.deckId) || "deck_default";
      const cardCreatedAt =
        typeof c.createdAt === "string" && c.createdAt.length <= 64
          ? c.createdAt
          : new Date().toISOString();
      const srsJson = sanitizeSrsJson(c.srs);

      if (c.cardType === "text" || (!c.imageUrl && typeof c.frontText === "string")) {
        const frontText =
          typeof c.frontText === "string"
            ? c.frontText.trim().slice(0, 1000)
            : "";
        const backText =
          typeof c.backText === "string"
            ? c.backText.trim().slice(0, 1000)
            : "";
        if (!frontText || !backText) continue;
        seenCardIds.add(clientId);
        const voiceLang =
          c.voiceLang === "en-GB" || c.voiceLang === "pt-BR"
            ? c.voiceLang
            : "en-US";
        safeCards.push({
          clientId,
          deckClientId,
          cardType: "text",
          word: frontText.slice(0, 200),
          translation: null,
          frontText,
          backText,
          voiceLang,
          imageUrl: null,
          authorName: null,
          authorUrl: null,
          source: null,
          srsJson,
          cardCreatedAt,
        });
      } else {
        const word =
          typeof c.word === "string" ? c.word.trim().slice(0, 200) : "";
        const imageUrl = sanitizeHttpsOnly(c.imageUrl);
        if (!word || !imageUrl) continue;
        seenCardIds.add(clientId);
        const source = c.source === "wikimedia" ? "wikimedia" : "unsplash";
        safeCards.push({
          clientId,
          deckClientId,
          cardType: "image",
          word,
          translation:
            typeof c.translation === "string"
              ? c.translation.trim().slice(0, 200) || null
              : null,
          frontText: null,
          backText: null,
          voiceLang: null,
          imageUrl,
          authorName:
            typeof c.authorName === "string" && c.authorName.trim()
              ? c.authorName.trim().slice(0, 120)
              : "Fotógrafo",
          authorUrl:
            sanitizeHttpsOnly(c.authorUrl) ||
            (source === "wikimedia"
              ? "https://commons.wikimedia.org/"
              : "https://unsplash.com/"),
          source,
          srsJson,
          cardCreatedAt,
        });
      }
    }

    const email = typeof decoded.email === "string" ? decoded.email : "";
    const summary = await syncUserWorkspace(
      decoded.uid,
      email,
      safeProfile,
      safeDecks,
      safeCards
    );

    return NextResponse.json(
      { ok: true, ...summary },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: "JSON inválido." },
        { status: 400, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    return NextResponse.json(
      { error: "Não foi possível salvar os dados na nuvem." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
