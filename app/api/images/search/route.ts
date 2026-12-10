import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  parseSafeUnsplashDownloadLocation,
  sanitizeExternalHttpsUrl,
  sanitizeSearchQuery,
} from "@/lib/security";

interface ImageResult {
  id: string;
  imageUrl: string;
  authorName: string;
  authorUrl: string;
  downloadLocation: string;
  alt: string;
  source: "unsplash" | "wikimedia";
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function buildUnsplashReferralUrl(rawUrl?: string): string {
  const fallback = "https://unsplash.com/?utm_source=flashcards&utm_medium=referral";
  const safeBase = sanitizeExternalHttpsUrl(rawUrl, "");
  if (!safeBase) return fallback;
  try {
    const url = new URL(safeBase);
    url.searchParams.set("utm_source", "flashcards");
    url.searchParams.set("utm_medium", "referral");
    return url.toString();
  } catch {
    return fallback;
  }
}

async function searchUnsplash(query: string, apiKey: string): Promise<ImageResult[]> {
  const endpoint = `https://api.unsplash.com/search/photos?per_page=9&lang=pt&query=${encodeURIComponent(query)}`;
  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Authorization: `Client-ID ${apiKey}`,
    },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Unsplash HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    results?: Array<{
      id?: string;
      alt_description?: string | null;
      urls?: { small?: string };
      user?: { name?: string; links?: { html?: string } };
      links?: { download_location?: string };
    }>;
  };

  const items = Array.isArray(data.results) ? data.results : [];
  return items
    .slice(0, 9)
    .map((item): ImageResult | null => {
      const safeImageUrl = sanitizeExternalHttpsUrl(item?.urls?.small, "");
      if (!safeImageUrl) return null;
      const safeDownload = item?.links?.download_location
        ? parseSafeUnsplashDownloadLocation(String(item.links.download_location)) || ""
        : "";
      return {
        id: String(item.id || "").slice(0, 64),
        imageUrl: safeImageUrl,
        authorName: item.user?.name ? String(item.user.name).slice(0, 100) : "Fotógrafo",
        authorUrl: buildUnsplashReferralUrl(item.user?.links?.html),
        downloadLocation: safeDownload,
        alt: item.alt_description ? String(item.alt_description).slice(0, 200) : query,
        source: "unsplash",
      };
    })
    .filter((item): item is ImageResult => item !== null);
}

async function fetchWikimediaQuery(searchTerm: string, fallbackAlt: string): Promise<ImageResult[]> {
  const endpoint =
    "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6" +
    `&gsrsearch=${encodeURIComponent(searchTerm)}` +
    "&gsrlimit=18&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=500&format=json";

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "User-Agent": "FlashcardsInglesAnki/1.0 (https://commons.wikimedia.org)",
    },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Wikimedia HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          pageid?: number;
          index?: number;
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            descriptionurl?: string;
            mime?: string;
            extmetadata?: {
              Artist?: { value?: string };
            };
          }>;
        }
      >;
    };
  };

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  pages.sort((a, b) => (a.index ?? 999) - (b.index ?? 999));

  const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const results: ImageResult[] = [];

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.thumburl || !info.mime || !allowedMimes.has(info.mime)) {
      continue;
    }
    const safeThumbUrl = sanitizeExternalHttpsUrl(info.thumburl, "");
    if (!safeThumbUrl) {
      continue;
    }
    const safeAuthorUrl = sanitizeExternalHttpsUrl(
      info.descriptionurl,
      "https://commons.wikimedia.org/"
    );
    const rawArtist = info.extmetadata?.Artist?.value || "";
    const cleanArtist = stripHtmlTags(rawArtist).slice(0, 100) || "Autor no Wikimedia Commons";
    const cleanTitle = (page.title || fallbackAlt)
      .replace(/^File:/i, "")
      .replace(/\.[^.]+$/, "")
      .slice(0, 200);

    results.push({
      id: `wm_${page.pageid ?? results.length}`,
      imageUrl: safeThumbUrl,
      authorName: cleanArtist,
      authorUrl: safeAuthorUrl,
      downloadLocation: "",
      alt: cleanTitle,
      source: "wikimedia",
    });

    if (results.length >= 9) {
      break;
    }
  }

  return results;
}

async function searchWikimedia(query: string): Promise<ImageResult[]> {
  const bitmapResults = await fetchWikimediaQuery(`${query} filetype:bitmap`, query);
  if (bitmapResults.length > 0) {
    return bitmapResults;
  }
  return fetchWikimediaQuery(query, query);
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`search:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas buscas seguidas. Aguarde alguns segundos e tente novamente." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  const rawQuery = req.nextUrl.searchParams.get("query");
  if (rawQuery && rawQuery.trim().length > 120) {
    return NextResponse.json(
      { error: "Digite no máximo 120 caracteres na busca." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const query = sanitizeSearchQuery(rawQuery);
  if (!query) {
    return NextResponse.json(
      { error: "Digite uma palavra em português para buscar imagens." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const envKey = process.env.UNSPLASH_ACCESS_KEY?.trim() || "";
  const hasUnsplashKey = Boolean(envKey && envKey !== "MY_UNSPLASH_ACCESS_KEY");

  if (hasUnsplashKey) {
    try {
      const results = await searchUnsplash(query, envKey);
      if (results.length > 0) {
        return NextResponse.json(
          { results, source: "unsplash" },
          { headers: { "Cache-Control": "private, no-store" } }
        );
      }
    } catch {
      // Automatically fall back to Wikimedia Commons if Unsplash fails or hits rate limit
    }
  }

  try {
    const results = await searchWikimedia(query);
    return NextResponse.json(
      { results, source: "wikimedia" },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível buscar imagens no momento. Tente novamente." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
