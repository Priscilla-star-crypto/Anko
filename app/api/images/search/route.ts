import { NextRequest, NextResponse } from "next/server";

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
  try {
    const url = new URL(rawUrl || "https://unsplash.com/");
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return fallback;
    }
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
    .filter((item) => Boolean(item?.urls?.small))
    .map((item) => ({
      id: String(item.id || ""),
      imageUrl: String(item.urls?.small || ""),
      authorName: item.user?.name ? String(item.user.name) : "Fotógrafo",
      authorUrl: buildUnsplashReferralUrl(item.user?.links?.html),
      downloadLocation: item.links?.download_location ? String(item.links.download_location) : "",
      alt: item.alt_description ? String(item.alt_description) : query,
      source: "unsplash" as const,
    }));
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
    const rawArtist = info.extmetadata?.Artist?.value || "";
    const cleanArtist = stripHtmlTags(rawArtist) || "Autor no Wikimedia Commons";
    const cleanTitle = (page.title || fallbackAlt).replace(/^File:/i, "").replace(/\.[^.]+$/, "");

    results.push({
      id: `wm_${page.pageid ?? results.length}`,
      imageUrl: info.thumburl,
      authorName: cleanArtist,
      authorUrl: info.descriptionurl || "https://commons.wikimedia.org/",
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
  const query = req.nextUrl.searchParams.get("query")?.trim() || "";
  if (!query) {
    return NextResponse.json(
      { error: "Digite uma palavra em português para buscar imagens." },
      { status: 400 }
    );
  }

  const envKey = process.env.UNSPLASH_ACCESS_KEY?.trim() || "";
  const hasUnsplashKey = Boolean(envKey && envKey !== "MY_UNSPLASH_ACCESS_KEY");

  if (hasUnsplashKey) {
    try {
      const results = await searchUnsplash(query, envKey);
      if (results.length > 0) {
        return NextResponse.json({ results, source: "unsplash" });
      }
    } catch {
      // Automatically fall back to Wikimedia Commons if Unsplash fails or hits rate limit
    }
  }

  try {
    const results = await searchWikimedia(query);
    return NextResponse.json({ results, source: "wikimedia" });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível buscar imagens no momento. Tente novamente." },
      { status: 502 }
    );
  }
}
