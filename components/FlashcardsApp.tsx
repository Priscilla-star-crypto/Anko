"use client";

import React, { useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crown,
  Download,
  FileJson,
  FileText,
  Flame,
  Folder,
  FolderInput,
  FolderPlus,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Move,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Split,
  Square,
  Star,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  User,
  Volume2,
  Wifi,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { OfflineIndicator } from "@/components/OfflineIndicator";

type ImageSource = "unsplash" | "wikimedia";
type CardType = "image" | "text";
type VoiceLang = "en-US" | "en-GB" | "pt-BR";
type SrsLevel = "novo" | "dificil" | "bom" | "otimo";
type SrsRating = "dificil" | "bom" | "otimo";
type StudyFilter = "due" | "dificil" | "all";
type BannerPresetId = "ocean" | "emerald" | "sunset" | "slate" | "violet" | "terracotta";

interface AvatarCrop {
  x: number;
  y: number;
  zoom: number;
}

interface StudyProfile {
  name: string;
  avatarUrl: string;
  avatarCrop: AvatarCrop;
  bannerUrl: string;
  bannerPreset: BannerPresetId;
  xp: number;
}

interface Patamar {
  id: string;
  level: number;
  name: string;
  minXp: number;
  description: string;
}

interface SrsData {
  level: SrsLevel;
  intervalDays: number;
  ease: number;
  reps: number;
  nextReviewAt: number;
}

interface ImageOption {
  id: string;
  imageUrl: string;
  authorName: string;
  authorUrl: string;
  downloadLocation: string;
  alt: string;
  source: ImageSource;
}

interface DeckFile {
  id: string;
  name: string;
  createdAt: string;
}

interface Flashcard {
  id: string;
  deckId?: string;
  cardType?: CardType;
  word: string;
  translation?: string;
  frontText?: string;
  backText?: string;
  voiceLang?: VoiceLang;
  imageUrl?: string;
  authorName?: string;
  authorUrl?: string;
  source?: ImageSource;
  srs?: SrsData;
  createdAt: string;
}

type ActiveTab = "create" | "study" | "list";

interface AlertState {
  message: string;
  type: "error" | "success" | "info";
}

const STORAGE_KEY_CARDS = "flashcards_deck_v1";
const STORAGE_KEY_DECKS = "flashcards_decks_v1";
const STORAGE_KEY_PROFILE = "flashcards_profile_v1";
const DEFAULT_DECK_ID = "geral";
const DEFAULT_DECK: DeckFile = {
  id: DEFAULT_DECK_ID,
  name: "Geral",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const DEFAULT_DECKS_LIST: DeckFile[] = [DEFAULT_DECK];
const XP_PER_OTIMO = 15;
const UTM_PARAMS = "utm_source=flashcards&utm_medium=referral";

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeAnkiFieldText(text: string): string {
  return escapeHtml(String(text).replace(/[\t\r\n]+/g, " ").trim());
}

function formatAnkiMultilineText(text: string): string {
  return escapeHtml(String(text).replace(/\t+/g, " ").trim()).replace(/\r?\n/g, "<br>");
}

function isTextCard(card: Flashcard): boolean {
  return card.cardType === "text" || (!card.imageUrl && Boolean(card.frontText));
}

function sanitizeUrl(rawUrl: string | undefined, fallback = ""): string {
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // ignore
  }
  return fallback;
}

function buildAttributionUrl(rawUrl: string | undefined, source: ImageSource): string {
  if (source === "wikimedia") {
    return sanitizeUrl(rawUrl, "https://commons.wikimedia.org/");
  }
  const fallback = `https://unsplash.com/?${UTM_PARAMS}`;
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

function getSourceMeta(source: ImageSource, authorUrl?: string) {
  if (source === "wikimedia") {
    return {
      sourceName: "Wikimedia Commons",
      sourceUrl: "https://commons.wikimedia.org/",
      authorUrl: sanitizeUrl(authorUrl, "https://commons.wikimedia.org/"),
    };
  }
  return {
    sourceName: "Unsplash",
    sourceUrl: `https://unsplash.com/?${UTM_PARAMS}`,
    authorUrl: buildAttributionUrl(authorUrl, "unsplash"),
  };
}

function Attribution({
  authorName,
  authorUrl,
  source,
}: {
  authorName: string;
  authorUrl?: string;
  source: ImageSource;
}) {
  const meta = getSourceMeta(source, authorUrl);
  return (
    <span>
      Foto de{" "}
      <a
        href={meta.authorUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 text-blue-600 dark:text-blue-400 hover:opacity-80"
      >
        {authorName || "Fotógrafo"}
      </a>{" "}
      no{" "}
      <a
        href={meta.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 text-blue-600 dark:text-blue-400 hover:opacity-80"
      >
        {meta.sourceName}
      </a>
    </span>
  );
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const OFFLINE_IMAGES_CACHE_NAME = "flashcards-images-v1";

async function cacheUrlsForOffline(urls: string[]): Promise<{ cached: number; failed: number }> {
  if (typeof window === "undefined" || !("caches" in window)) {
    return { cached: 0, failed: urls.length };
  }
  const unique = Array.from(new Set(urls.map((u) => sanitizeUrl(u)).filter(Boolean)));
  if (unique.length === 0) {
    return { cached: 0, failed: 0 };
  }

  const cache = await window.caches.open(OFFLINE_IMAGES_CACHE_NAME);
  let cached = 0;
  let failed = 0;

  await Promise.all(
    unique.map(async (url) => {
      try {
        const existing = await cache.match(url);
        if (existing) {
          cached += 1;
          return;
        }
        const response = await fetch(url, { mode: "no-cors" });
        if (response.type === "opaque" || response.ok) {
          await cache.put(url, response);
          cached += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    })
  );

  return { cached, failed };
}

const EMPTY_CARDS: Flashcard[] = [];
let cachedRawCards: string | null = null;
let cachedParsedCards: Flashcard[] = EMPTY_CARDS;
const storeListeners = new Set<() => void>();

function subscribeDeck(callback: () => void) {
  storeListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_CARDS) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    storeListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function isValidCard(item: unknown): item is Flashcard {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  if (obj.cardType === "text" || (!obj.imageUrl && typeof obj.frontText === "string")) {
    return typeof obj.frontText === "string" && obj.frontText.trim().length > 0 && typeof obj.backText === "string" && obj.backText.trim().length > 0;
  }
  return typeof obj.word === "string" && obj.word.trim().length > 0 && typeof obj.imageUrl === "string" && Boolean(sanitizeUrl(obj.imageUrl));
}

function getDeckSnapshot(): Flashcard[] {
  const raw = safeStorageGet(STORAGE_KEY_CARDS);
  if (raw === cachedRawCards) return cachedParsedCards;
  cachedRawCards = raw;
  if (!raw) {
    cachedParsedCards = EMPTY_CARDS;
    return cachedParsedCards;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedParsedCards = parsed.filter(isValidCard);
      return cachedParsedCards;
    }
  } catch {
    // ignore invalid localStorage
  }
  cachedParsedCards = EMPTY_CARDS;
  return cachedParsedCards;
}

function getServerDeckSnapshot(): Flashcard[] {
  return EMPTY_CARDS;
}

function slugifyFileName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "arquivo";
}

function generateDeckId(name: string): string {
  return `deck_${slugifyFileName(name)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getCardDeckId(card: Flashcard, validDeckIds?: Set<string>): string {
  if (card.deckId && (!validDeckIds || validDeckIds.has(card.deckId))) {
    return card.deckId;
  }
  return DEFAULT_DECK_ID;
}

let cachedRawDecks: string | null = null;
let cachedParsedDecks: DeckFile[] = DEFAULT_DECKS_LIST;
const decksListeners = new Set<() => void>();

function subscribeDecks(callback: () => void) {
  decksListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_DECKS) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    decksListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function parseDecksData(raw: unknown): DeckFile[] {
  if (!Array.isArray(raw)) return DEFAULT_DECKS_LIST;
  const seen = new Set<string>();
  const custom: DeckFile[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 40) : "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    if (id === DEFAULT_DECK_ID) continue;
    custom.push({
      id,
      name,
      createdAt: typeof obj.createdAt === "string" ? obj.createdAt : new Date().toISOString(),
    });
  }
  return [DEFAULT_DECK, ...custom];
}

function getDecksSnapshot(): DeckFile[] {
  const raw = safeStorageGet(STORAGE_KEY_DECKS);
  if (raw === cachedRawDecks) return cachedParsedDecks;
  cachedRawDecks = raw;
  if (!raw) {
    cachedParsedDecks = DEFAULT_DECKS_LIST;
    return cachedParsedDecks;
  }
  try {
    cachedParsedDecks = parseDecksData(JSON.parse(raw));
    return cachedParsedDecks;
  } catch {
    cachedParsedDecks = DEFAULT_DECKS_LIST;
    return cachedParsedDecks;
  }
}

function getServerDecksSnapshot(): DeckFile[] {
  return DEFAULT_DECKS_LIST;
}

function writeDecksToStore(nextDecks: DeckFile[]): boolean {
  const normalized = parseDecksData(nextDecks);
  const serialized = JSON.stringify(normalized);
  cachedRawDecks = serialized;
  cachedParsedDecks = normalized;
  const ok = safeStorageSet(STORAGE_KEY_DECKS, serialized);
  decksListeners.forEach((listener) => listener());
  return ok;
}

function sanitizeProfileImageSrc(rawUrl: string | undefined): string {
  if (!rawUrl) return "";
  const trimmed = rawUrl.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeUrl(trimmed);
}

const BANNER_PRESETS: Array<{ id: BannerPresetId; label: string; className: string }> = [
  { id: "ocean", label: "Oceano", className: "bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700" },
  { id: "emerald", label: "Floresta", className: "bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700" },
  { id: "sunset", label: "Entardecer", className: "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600" },
  { id: "slate", label: "Grafite", className: "bg-gradient-to-r from-slate-700 via-slate-800 to-slate-900" },
  { id: "violet", label: "Violeta", className: "bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600" },
  { id: "terracotta", label: "Terracota", className: "bg-gradient-to-r from-stone-700 via-amber-800 to-orange-800" },
];

function getBannerPresetClass(presetId: BannerPresetId): string {
  return BANNER_PRESETS.find((p) => p.id === presetId)?.className ?? BANNER_PRESETS[0].className;
}

const PATAMARES: Patamar[] = [
  { id: "iniciante", level: 1, name: "Iniciante", minXp: 0, description: "Primeiros passos no vocabulário" },
  { id: "explorador", level: 2, name: "Explorador", minXp: 45, description: "3 avaliações Ótimo alcançadas" },
  { id: "aprendiz", level: 3, name: "Aprendiz", minXp: 150, description: "Constância na memorização" },
  { id: "praticante", level: 4, name: "Praticante", minXp: 300, description: "Vocabulário em ritmo forte" },
  { id: "fluente", level: 5, name: "Fluente", minXp: 600, description: "Domínio sólido das palavras" },
  { id: "mestre", level: 6, name: "Mestre", minXp: 1000, description: "Memória afiada no longo prazo" },
  { id: "poliglota", level: 7, name: "Poliglota", minXp: 1500, description: "Patamar máximo de excelência" },
];

function getPatamarProgress(xp: number) {
  const safeXp = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  let currentIndex = 0;
  for (let i = 0; i < PATAMARES.length; i++) {
    if (safeXp >= PATAMARES[i].minXp) {
      currentIndex = i;
    }
  }
  const current = PATAMARES[currentIndex];
  const next = PATAMARES[currentIndex + 1] ?? null;
  const xpInCurrentTier = safeXp - current.minXp;
  const xpTierSpan = next ? next.minXp - current.minXp : 0;
  const progressPercent = next
    ? Math.min(100, Math.max(0, Math.round((xpInCurrentTier / xpTierSpan) * 100)))
    : 100;
  const xpRemaining = next ? Math.max(0, next.minXp - safeXp) : 0;
  return { current, next, safeXp, progressPercent, xpRemaining };
}

function PatamarIcon({ level, className }: { level: number; className?: string }) {
  switch (level) {
    case 2:
      return <Compass className={className} />;
    case 3:
      return <BookOpen className={className} />;
    case 4:
      return <Flame className={className} />;
    case 5:
      return <Star className={className} />;
    case 6:
      return <Crown className={className} />;
    case 7:
      return <Trophy className={className} />;
    default:
      return <Award className={className} />;
  }
}

const DEFAULT_AVATAR_CROP: AvatarCrop = {
  x: 0,
  y: 0,
  zoom: 1,
};

function parseAvatarCrop(raw: unknown): AvatarCrop {
  if (!raw || typeof raw !== "object") return DEFAULT_AVATAR_CROP;
  const obj = raw as Record<string, unknown>;
  const x =
    typeof obj.x === "number" && Number.isFinite(obj.x)
      ? Math.max(-50, Math.min(50, Math.round(obj.x)))
      : 0;
  const y =
    typeof obj.y === "number" && Number.isFinite(obj.y)
      ? Math.max(-50, Math.min(50, Math.round(obj.y)))
      : 0;
  const zoom =
    typeof obj.zoom === "number" && Number.isFinite(obj.zoom)
      ? Math.max(1, Math.min(2.8, Number(obj.zoom.toFixed(2))))
      : 1;
  return { x, y, zoom };
}

const DEFAULT_PROFILE: StudyProfile = {
  name: "Estudante",
  avatarUrl: "",
  avatarCrop: DEFAULT_AVATAR_CROP,
  bannerUrl: "",
  bannerPreset: "ocean",
  xp: 0,
};

let cachedRawProfile: string | null = null;
let cachedParsedProfile: StudyProfile = DEFAULT_PROFILE;
const profileListeners = new Set<() => void>();

function subscribeProfile(callback: () => void) {
  profileListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_PROFILE) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    profileListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function parseProfileData(raw: unknown): StudyProfile {
  if (!raw || typeof raw !== "object") return DEFAULT_PROFILE;
  const obj = raw as Record<string, unknown>;
  const name =
    typeof obj.name === "string" && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 40)
      : DEFAULT_PROFILE.name;
  const avatarUrl =
    typeof obj.avatarUrl === "string" ? sanitizeProfileImageSrc(obj.avatarUrl) : "";
  const avatarCrop = parseAvatarCrop(obj.avatarCrop);
  const bannerUrl =
    typeof obj.bannerUrl === "string" ? sanitizeProfileImageSrc(obj.bannerUrl) : "";
  const presetValid = BANNER_PRESETS.some((p) => p.id === obj.bannerPreset);
  const bannerPreset: BannerPresetId = presetValid
    ? (obj.bannerPreset as BannerPresetId)
    : DEFAULT_PROFILE.bannerPreset;
  const xp =
    typeof obj.xp === "number" && Number.isFinite(obj.xp) && obj.xp >= 0
      ? Math.floor(obj.xp)
      : 0;
  return { name, avatarUrl, avatarCrop, bannerUrl, bannerPreset, xp };
}

function getProfileSnapshot(): StudyProfile {
  const raw = safeStorageGet(STORAGE_KEY_PROFILE);
  if (raw === cachedRawProfile) return cachedParsedProfile;
  cachedRawProfile = raw;
  if (!raw) {
    cachedParsedProfile = DEFAULT_PROFILE;
    return cachedParsedProfile;
  }
  try {
    cachedParsedProfile = parseProfileData(JSON.parse(raw));
    return cachedParsedProfile;
  } catch {
    cachedParsedProfile = DEFAULT_PROFILE;
    return cachedParsedProfile;
  }
}

function getServerProfileSnapshot(): StudyProfile {
  return DEFAULT_PROFILE;
}

function writeProfileToStore(nextProfile: StudyProfile): boolean {
  const normalized = parseProfileData(nextProfile);
  const serialized = JSON.stringify(normalized);
  cachedRawProfile = serialized;
  cachedParsedProfile = normalized;
  const ok = safeStorageSet(STORAGE_KEY_PROFILE, serialized);
  profileListeners.forEach((listener) => listener());
  return ok;
}

function readAndResizeImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Selecione um arquivo de imagem válido."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem selecionada."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new window.Image();
      img.onerror = () => reject(new Error("Formato de imagem não suportado."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const resized = canvas.toDataURL("image/jpeg", quality);
        resolve(resized);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function writeDeckToStore(nextCards: Flashcard[]): boolean {
  const serialized = JSON.stringify(nextCards);
  cachedRawCards = serialized;
  cachedParsedCards = nextCards;
  const ok = safeStorageSet(STORAGE_KEY_CARDS, serialized);
  storeListeners.forEach((listener) => listener());
  return ok;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function getNowMs(): number {
  return Date.now();
}

const DEFAULT_SRS: SrsData = {
  level: "novo",
  intervalDays: 0,
  ease: 2.5,
  reps: 0,
  nextReviewAt: 0,
};

function parseSrsData(raw: unknown): SrsData | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const level: SrsLevel =
    obj.level === "dificil" || obj.level === "bom" || obj.level === "otimo" || obj.level === "novo"
      ? obj.level
      : "novo";
  const intervalDays =
    typeof obj.intervalDays === "number" && Number.isFinite(obj.intervalDays) && obj.intervalDays >= 0
      ? obj.intervalDays
      : 0;
  const ease =
    typeof obj.ease === "number" && Number.isFinite(obj.ease) && obj.ease >= 1.3
      ? Math.min(3.5, obj.ease)
      : 2.5;
  const reps =
    typeof obj.reps === "number" && Number.isFinite(obj.reps) && obj.reps >= 0
      ? Math.floor(obj.reps)
      : 0;
  const nextReviewAt =
    typeof obj.nextReviewAt === "number" && Number.isFinite(obj.nextReviewAt) && obj.nextReviewAt >= 0
      ? obj.nextReviewAt
      : 0;
  return { level, intervalDays, ease, reps, nextReviewAt };
}

function calculateNextSrs(current: SrsData | undefined, rating: SrsRating, nowMs: number): SrsData {
  const base = current ?? DEFAULT_SRS;

  if (rating === "dificil") {
    const nextEase = Math.max(1.3, Number((base.ease - 0.2).toFixed(2)));
    return {
      level: "dificil",
      intervalDays: 0,
      ease: nextEase,
      reps: 0,
      nextReviewAt: nowMs + 60_000,
    };
  }

  if (rating === "bom") {
    const nextReps = base.reps + 1;
    const nextInterval =
      base.reps === 0
        ? 1
        : base.reps === 1
          ? 3
          : Math.max(4, Math.round(Math.max(1, base.intervalDays) * base.ease));
    return {
      level: "bom",
      intervalDays: nextInterval,
      ease: base.ease,
      reps: nextReps,
      nextReviewAt: nowMs + nextInterval * DAY_MS,
    };
  }

  const nextReps = base.reps + 1;
  const nextEase = Math.min(3.0, Number((base.ease + 0.15).toFixed(2)));
  const nextInterval =
    base.reps === 0
      ? 4
      : base.reps === 1
        ? 10
        : Math.max(6, Math.round(Math.max(1, base.intervalDays) * nextEase * 1.3));
  return {
    level: "otimo",
    intervalDays: nextInterval,
    ease: nextEase,
    reps: nextReps,
    nextReviewAt: nowMs + nextInterval * DAY_MS,
  };
}

function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return "Rever logo";
  if (intervalDays === 1) return "1 dia";
  return `${intervalDays} dias`;
}

function previewNextInterval(srs: SrsData | undefined, rating: SrsRating): string {
  const next = calculateNextSrs(srs, rating, 0);
  return formatIntervalLabel(next.intervalDays);
}

function isCardDue(card: Flashcard, nowMs: number): boolean {
  if (!card.srs || card.srs.level === "novo" || card.srs.level === "dificil") return true;
  return card.srs.nextReviewAt <= nowMs;
}

function buildStudyQueue(cards: Flashcard[], nowMs: number, filter: StudyFilter): string[] {
  if (filter === "all") {
    return cards.map((c) => c.id);
  }
  if (filter === "dificil") {
    return cards.filter((c) => c.srs?.level === "dificil").map((c) => c.id);
  }
  const due = cards.filter((c) => isCardDue(c, nowMs));
  const hard = due.filter((c) => c.srs?.level === "dificil");
  const fresh = due.filter((c) => !c.srs || c.srs.level === "novo");
  const scheduled = due.filter((c) => c.srs && c.srs.level !== "dificil" && c.srs.level !== "novo");
  return [...hard, ...fresh, ...scheduled].map((c) => c.id);
}

function getLevelBadgeMeta(level: SrsLevel): { label: string; className: string } {
  switch (level) {
    case "dificil":
      return {
        label: "Difícil",
        className: "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300",
      };
    case "bom":
      return {
        label: "Bom",
        className: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
      };
    case "otimo":
      return {
        label: "Ótimo",
        className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
      };
    default:
      return {
        label: "Novo",
        className: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
      };
  }
}

function formatReviewSummary(srs: SrsData | undefined, nowMs: number): string {
  if (!srs || srs.level === "novo") return "Ainda não estudado";
  if (srs.level === "dificil") return "Revisão frequente";
  if (nowMs > 0 && srs.nextReviewAt <= nowMs) return "Pronto para revisar";
  if (nowMs > 0 && srs.nextReviewAt > nowMs) {
    const daysLeft = Math.max(1, Math.ceil((srs.nextReviewAt - nowMs) / DAY_MS));
    return daysLeft === 1 ? "Reaparece em 1 dia" : `Reaparece em ${daysLeft} dias`;
  }
  return formatIntervalLabel(srs.intervalDays);
}

function generateCardId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `card_${crypto.randomUUID()}`;
  }
  return `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function FlashcardsApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("create");
  const [createMode, setCreateMode] = useState<CardType>("image");
  const cards = useSyncExternalStore(subscribeDeck, getDeckSnapshot, getServerDeckSnapshot);
  const decks = useSyncExternalStore(subscribeDecks, getDecksSnapshot, getServerDecksSnapshot);
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);

  const [createDeckId, setCreateDeckId] = useState<string>(DEFAULT_DECK_ID);
  const [isAddingCreateDeck, setIsAddingCreateDeck] = useState(false);
  const [newCreateDeckName, setNewCreateDeckName] = useState("");

  const [word, setWord] = useState("");
  const [frontText, setFrontText] = useState("");
  const [backText, setBackText] = useState("");
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-US");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ImageOption[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<ImageOption | null>(null);
  const [searchAlert, setSearchAlert] = useState<AlertState | null>(null);
  const [saveAlert, setSaveAlert] = useState<AlertState | null>(null);

  const [studyDeckFilter, setStudyDeckFilter] = useState<string>("all");
  const [studyFilter, setStudyFilter] = useState<StudyFilter>("due");
  const [studyQueue, setStudyQueue] = useState<string[]>([]);
  const [studyIndex, setStudyIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [studyNotice, setStudyNotice] = useState<string | null>(null);
  const [referenceNowMs, setReferenceNowMs] = useState<number>(() => Date.now());

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showPatamares, setShowPatamares] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftAvatarUrl, setDraftAvatarUrl] = useState(profile.avatarUrl);
  const [draftAvatarCrop, setDraftAvatarCrop] = useState<AvatarCrop>(profile.avatarCrop);
  const [draftBannerUrl, setDraftBannerUrl] = useState(profile.bannerUrl);
  const [draftBannerPreset, setDraftBannerPreset] = useState<BannerPresetId>(profile.bannerPreset);
  const [profileAlert, setProfileAlert] = useState<AlertState | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [failedBannerUrl, setFailedBannerUrl] = useState<string | null>(null);
  const [failedStudyImageUrl, setFailedStudyImageUrl] = useState<string | null>(null);
  const [offlineCacheStatus, setOfflineCacheStatus] = useState<"idle" | "caching" | "ready" | "partial">("idle");
  const [offlineCacheCount, setOfflineCacheCount] = useState(0);

  const [listDeckFilter, setListDeckFilter] = useState<string>("all");
  const [separationMode, setSeparationMode] = useState(false);
  const [separationTargetDeckId, setSeparationTargetDeckId] = useState<string>(DEFAULT_DECK_ID);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [isCreatingListDeck, setIsCreatingListDeck] = useState(false);
  const [newListDeckName, setNewListDeckName] = useState("");
  const [isRenamingListDeck, setIsRenamingListDeck] = useState(false);
  const [renameListDeckName, setRenameListDeckName] = useState("");

  const isOnline = useOnlineStatus();

  const [listAlert, setListAlert] = useState<AlertState | null>(null);

  const wordInputRef = useRef<HTMLInputElement | null>(null);
  const frontTextRef = useRef<HTMLTextAreaElement | null>(null);
  const backTextRef = useRef<HTMLTextAreaElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    boxSize: number;
  } | null>(null);

  const saveDeck = (nextCards: Flashcard[]) => {
    const ok = writeDeckToStore(nextCards);
    if (!ok) {
      setSaveAlert({
        message: "Aviso: o navegador bloqueou o armazenamento local. Os cartões ficam apenas nesta aba.",
        type: "error",
      });
    }
  };

  const saveProfile = (nextProfile: StudyProfile): boolean => {
    const ok = writeProfileToStore(nextProfile);
    if (!ok) {
      setProfileAlert({
        message: "O navegador bloqueou o armazenamento local. Tente uma imagem menor ou use um link.",
        type: "error",
      });
    }
    return ok;
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakText = (rawText: string, lang: VoiceLang, onUnsupportedOrEmpty?: (msg: string) => void) => {
    const clean = rawText.trim();
    if (!clean) {
      onUnsupportedOrEmpty?.("Digite o texto no verso antes de ouvir a pronúncia.");
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onUnsupportedOrEmpty?.("Seu navegador não suporta leitura por voz.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = lang;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = lang.split("-")[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCacheDeckOffline = async (
    targetCards: Flashcard[] = cards,
    targetProfile: StudyProfile = profile
  ) => {
    const urls = [
      ...targetCards.filter((c) => !isTextCard(c)).map((c) => c.imageUrl || ""),
      targetProfile.avatarUrl,
      targetProfile.bannerUrl,
    ].filter((u) => Boolean(sanitizeUrl(u)));

    if (urls.length === 0) {
      setOfflineCacheCount(0);
      setOfflineCacheStatus("ready");
      return;
    }

    if (!isOnline) return;

    setOfflineCacheStatus("caching");
    const result = await cacheUrlsForOffline(urls);
    setOfflineCacheCount(result.cached);
    setOfflineCacheStatus(result.failed === 0 ? "ready" : "partial");
  };

  const handleSearch = async () => {
    const query = word.trim();
    setSaveAlert(null);

    if (!isOnline) {
      setSearchAlert({
        message:
          "Você está offline. Use 'Com caixa de texto' para criar cartões sem internet ou acesse a aba Estudar.",
        type: "info",
      });
      return;
    }

    if (!query) {
      setSearchAlert({
        message: "Digite uma palavra em português para buscar imagens.",
        type: "error",
      });
      wordInputRef.current?.focus();
      return;
    }

    setSearching(true);
    setSearchAlert({ message: "Buscando imagens...", type: "info" });
    setSearchResults([]);
    setSelectedPhoto(null);

    try {
      const response = await fetch(`/api/images/search?query=${encodeURIComponent(query)}`);
      const payload = (await response.json()) as {
        results?: ImageOption[];
        error?: string;
      };

      if (!response.ok) {
        setSearchAlert({
          message: payload?.error || "Não foi possível buscar imagens agora. Tente novamente.",
          type: "error",
        });
        return;
      }

      const items = Array.isArray(payload?.results) ? payload.results : [];
      const sanitized = items
        .slice(0, 9)
        .map((item) => {
          const source: ImageSource = item.source === "unsplash" ? "unsplash" : "wikimedia";
          return {
            id: String(item.id || ""),
            imageUrl: sanitizeUrl(item.imageUrl),
            authorName: item.authorName ? String(item.authorName) : "Fotógrafo",
            authorUrl: buildAttributionUrl(item.authorUrl, source),
            downloadLocation: sanitizeUrl(item.downloadLocation),
            alt: item.alt ? String(item.alt) : query,
            source,
          };
        })
        .filter((item) => Boolean(item.imageUrl));

      if (sanitized.length === 0) {
        setSearchAlert({
          message: `Nenhuma imagem encontrada para "${query}". Tente outra palavra.`,
          type: "info",
        });
        return;
      }

      setSearchResults(sanitized);
      setSearchAlert(null);
    } catch {
      setSearchAlert({
        message: "Falha de conexão ao buscar imagens. Verifique sua internet e tente novamente.",
        type: "error",
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();

    if (createMode === "text") {
      const trimmedFront = frontText.trim();
      const trimmedBack = backText.trim();

      if (!trimmedFront) {
        setSaveAlert({ message: "Preencha a frente do cartão antes de salvar.", type: "error" });
        frontTextRef.current?.focus();
        return;
      }

      if (!trimmedBack) {
        setSaveAlert({ message: "Preencha o verso do cartão antes de salvar.", type: "error" });
        backTextRef.current?.focus();
        return;
      }

      const newCard: Flashcard = {
        id: generateCardId(),
        deckId: safeCreateDeckId,
        cardType: "text",
        word: trimmedFront,
        frontText: trimmedFront,
        backText: trimmedBack,
        voiceLang,
        srs: { ...DEFAULT_SRS },
        createdAt: new Date().toISOString(),
      };

      const nextCards = [newCard, ...cards];
      saveDeck(nextCards);
      setStudyQueue((prev) => [newCard.id, ...prev]);
      setStudyIndex(0);
      setIsFlipped(false);

      setFrontText("");
      setBackText("");
      setSaveAlert({
        message: `Cartão de texto salvo no arquivo "${deckNameById.get(safeCreateDeckId) || "Geral"}"!`,
        type: "success",
      });
      frontTextRef.current?.focus();
      return;
    }

    const trimmedWord = word.trim();

    if (!trimmedWord) {
      setSaveAlert({ message: "Preencha a palavra antes de salvar.", type: "error" });
      wordInputRef.current?.focus();
      return;
    }

    if (!selectedPhoto) {
      setSaveAlert({
        message: "Busque e selecione uma imagem para a frente do cartão.",
        type: "error",
      });
      if (thumbRefs.current[0]) {
        thumbRefs.current[0].focus();
      }
      return;
    }

    const newCard: Flashcard = {
      id: generateCardId(),
      deckId: safeCreateDeckId,
      cardType: "image",
      word: trimmedWord,
      imageUrl: selectedPhoto.imageUrl,
      authorName: selectedPhoto.authorName,
      authorUrl: selectedPhoto.authorUrl,
      source: selectedPhoto.source,
      srs: { ...DEFAULT_SRS },
      createdAt: new Date().toISOString(),
    };

    const nextCards = [newCard, ...cards];
    saveDeck(nextCards);
    setStudyQueue((prev) => [newCard.id, ...prev]);
    setStudyIndex(0);
    setIsFlipped(false);

    if (isOnline && selectedPhoto.imageUrl) {
      void cacheUrlsForOffline([selectedPhoto.imageUrl]);
    }

    if (selectedPhoto.downloadLocation) {
      fetch("/api/images/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ downloadLocation: selectedPhoto.downloadLocation }),
      }).catch(() => {});
    }

    setWord("");
    setSearchResults([]);
    setSelectedPhoto(null);
    setSearchAlert(null);
    setSaveAlert({
      message: `Cartão "${newCard.word}" salvo no arquivo "${deckNameById.get(safeCreateDeckId) || "Geral"}"!`,
      type: "success",
    });
    wordInputRef.current?.focus();
  };

  const handleThumbKeyDown = (e: React.KeyboardEvent, index: number) => {
    const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;
    const cols = isMobile ? 2 : 3;
    let next: number | null = null;

    if (e.key === "ArrowRight") next = index + 1;
    else if (e.key === "ArrowLeft") next = index - 1;
    else if (e.key === "ArrowDown") next = index + cols;
    else if (e.key === "ArrowUp") next = index - cols;

    if (next !== null) {
      e.preventDefault();
      if (next >= 0 && next < searchResults.length) {
        thumbRefs.current[next]?.focus();
      }
    }
  };

  const validDeckIdSet = new Set(decks.map((d) => d.id));
  const deckNameById = new Map(decks.map((d) => [d.id, d.name]));

  const safeCreateDeckId = validDeckIdSet.has(createDeckId) ? createDeckId : DEFAULT_DECK_ID;
  const safeStudyDeckFilter =
    studyDeckFilter === "all" || validDeckIdSet.has(studyDeckFilter) ? studyDeckFilter : "all";
  const safeListDeckFilter =
    listDeckFilter === "all" || validDeckIdSet.has(listDeckFilter) ? listDeckFilter : "all";
  const safeSeparationTargetDeckId = validDeckIdSet.has(separationTargetDeckId)
    ? separationTargetDeckId
    : DEFAULT_DECK_ID;

  const visibleListCards =
    safeListDeckFilter === "all"
      ? cards
      : cards.filter((c) => getCardDeckId(c, validDeckIdSet) === safeListDeckFilter);

  const studyDeckCards =
    safeStudyDeckFilter === "all"
      ? cards
      : cards.filter((c) => getCardDeckId(c, validDeckIdSet) === safeStudyDeckFilter);

  const handleCreateDeck = (
    rawName: string,
    target: "create" | "list" | "separation"
  ) => {
    const clean = rawName.trim().slice(0, 40);
    if (!clean) {
      if (target === "create") {
        setSaveAlert({ message: "Digite o nome do novo arquivo.", type: "error" });
      } else {
        setListAlert({ message: "Digite o nome do novo arquivo.", type: "error" });
      }
      return;
    }

    const existing = decks.find((d) => d.name.toLowerCase() === clean.toLowerCase());
    if (existing) {
      if (target === "create") {
        setCreateDeckId(existing.id);
        setIsAddingCreateDeck(false);
        setNewCreateDeckName("");
        setSaveAlert({
          message: `Arquivo "${existing.name}" selecionado.`,
          type: "success",
        });
      } else if (target === "separation") {
        setSeparationTargetDeckId(existing.id);
        setIsCreatingListDeck(false);
        setNewListDeckName("");
        setListAlert({
          message: `Arquivo "${existing.name}" selecionado como destino.`,
          type: "info",
        });
      } else {
        setListDeckFilter(existing.id);
        setIsCreatingListDeck(false);
        setNewListDeckName("");
        setListAlert({
          message: `Exibindo arquivo "${existing.name}".`,
          type: "info",
        });
      }
      return;
    }

    const newDeck: DeckFile = {
      id: generateDeckId(clean),
      name: clean,
      createdAt: new Date().toISOString(),
    };
    writeDecksToStore([...decks, newDeck]);

    if (target === "create") {
      setCreateDeckId(newDeck.id);
      setIsAddingCreateDeck(false);
      setNewCreateDeckName("");
      setSaveAlert({
        message: `Arquivo "${newDeck.name}" criado e selecionado.`,
        type: "success",
      });
    } else if (target === "separation") {
      setSeparationTargetDeckId(newDeck.id);
      setIsCreatingListDeck(false);
      setNewListDeckName("");
      setListAlert({
        message: `Arquivo "${newDeck.name}" criado para separação.`,
        type: "success",
      });
    } else {
      setListDeckFilter(newDeck.id);
      setIsCreatingListDeck(false);
      setNewListDeckName("");
      setListAlert({
        message: `Arquivo "${newDeck.name}" criado com sucesso.`,
        type: "success",
      });
    }
  };

  const handleRenameActiveDeck = () => {
    if (safeListDeckFilter === "all" || safeListDeckFilter === DEFAULT_DECK_ID) return;
    const clean = renameListDeckName.trim().slice(0, 40);
    if (!clean) {
      setListAlert({ message: "Digite um nome válido para o arquivo.", type: "error" });
      return;
    }
    const nextDecks = decks.map((d) =>
      d.id === safeListDeckFilter ? { ...d, name: clean } : d
    );
    writeDecksToStore(nextDecks);
    setIsRenamingListDeck(false);
    setRenameListDeckName("");
    setListAlert({ message: `Arquivo renomeado para "${clean}".`, type: "success" });
  };

  const handleDeleteActiveDeck = () => {
    if (safeListDeckFilter === "all" || safeListDeckFilter === DEFAULT_DECK_ID) return;
    const targetName = deckNameById.get(safeListDeckFilter) || "Arquivo";
    const movedCards = cards.map((c) =>
      getCardDeckId(c, validDeckIdSet) === safeListDeckFilter
        ? { ...c, deckId: DEFAULT_DECK_ID }
        : c
    );
    saveDeck(movedCards);
    writeDecksToStore(decks.filter((d) => d.id !== safeListDeckFilter));
    setListDeckFilter("all");
    setIsRenamingListDeck(false);
    setListAlert({
      message: `Arquivo "${targetName}" excluído. Os cartões foram movidos para Geral.`,
      type: "info",
    });
  };

  const handleMoveSingleCardToDeck = (cardId: string, targetDeckId: string) => {
    const resolvedTarget = validDeckIdSet.has(targetDeckId) ? targetDeckId : DEFAULT_DECK_ID;
    const nextCards = cards.map((c) =>
      c.id === cardId ? { ...c, deckId: resolvedTarget } : c
    );
    saveDeck(nextCards);
    setListAlert({
      message: `Cartão movido para o arquivo "${deckNameById.get(resolvedTarget) || "Geral"}".`,
      type: "success",
    });
  };

  const handleToggleSelectCard = (cardId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handleMoveSelectedCards = () => {
    if (selectedCardIds.length === 0) {
      setListAlert({
        message: "Selecione pelo menos 1 cartão para separar neste arquivo.",
        type: "error",
      });
      return;
    }
    const selectedSet = new Set(selectedCardIds);
    const targetDeckId = safeSeparationTargetDeckId;
    const targetName = deckNameById.get(targetDeckId) || "Geral";
    const nextCards = cards.map((c) =>
      selectedSet.has(c.id) ? { ...c, deckId: targetDeckId } : c
    );
    saveDeck(nextCards);
    setSelectedCardIds([]);
    setListAlert({
      message: `${selectedSet.size} cartão(ões) separado(s) no arquivo "${targetName}".`,
      type: "success",
    });
  };

  const moveCardById = (cardId: string, direction: -1 | 1) => {
    const visibleIndex = visibleListCards.findIndex((c) => c.id === cardId);
    const swapIndex = visibleIndex + direction;
    if (visibleIndex < 0 || swapIndex < 0 || swapIndex >= visibleListCards.length) return;
    const targetSwapId = visibleListCards[swapIndex].id;
    const globalFrom = cards.findIndex((c) => c.id === cardId);
    const globalTo = cards.findIndex((c) => c.id === targetSwapId);
    if (globalFrom < 0 || globalTo < 0) return;
    const copy = [...cards];
    const [moved] = copy.splice(globalFrom, 1);
    copy.splice(globalTo, 0, moved);
    saveDeck(copy);
    setStudyIndex(0);
    setIsFlipped(false);
  };

  const handleSortAZ = () => {
    if (cards.length < 2) return;
    const sorted = [...cards].sort((a, b) => {
      const aLabel = isTextCard(a) ? (a.frontText || a.word) : a.word;
      const bLabel = isTextCard(b) ? (b.frontText || b.word) : b.word;
      return aLabel.localeCompare(bLabel, "pt-BR", { sensitivity: "base" });
    });
    saveDeck(sorted);
    setStudyIndex(0);
    setIsFlipped(false);
    setListAlert({
      message: "Cartões organizados em ordem alfabética (A–Z).",
      type: "success",
    });
  };

  const handleDeleteCardById = (cardId: string) => {
    const copy = cards.filter((c) => c.id !== cardId);
    saveDeck(copy);
    setStudyQueue((prev) => prev.filter((id) => id !== cardId));
    setSelectedCardIds((prev) => prev.filter((id) => id !== cardId));
    setStudyIndex((prev) => Math.max(0, Math.min(prev, copy.length - 1)));
    setIsFlipped(false);
    setListAlert({ message: "Cartão excluído.", type: "info" });
  };

  const handleResetLevels = () => {
    if (cards.length === 0) return;
    const resetCards = cards.map((card) => ({
      ...card,
      srs: { ...DEFAULT_SRS },
    }));
    saveDeck(resetCards);
    const now = Date.now();
    setReferenceNowMs(now);
    const filteredForStudy =
      safeStudyDeckFilter === "all"
        ? resetCards
        : resetCards.filter((c) => getCardDeckId(c, validDeckIdSet) === safeStudyDeckFilter);
    setStudyQueue(buildStudyQueue(filteredForStudy, now, studyFilter));
    setStudyIndex(0);
    setIsFlipped(false);
    setListAlert({
      message: "Níveis de todos os cartões redefinidos para Novo.",
      type: "success",
    });
  };

  const buildAnkiTxtContent = (targetCards: Flashcard[]): string => {
    const lines = ["#separator:tab", "#html:true"];
    for (const card of targetCards) {
      if (isTextCard(card)) {
        const front = formatAnkiMultilineText(card.frontText || card.word);
        const back = formatAnkiMultilineText(card.backText || card.translation || "");
        lines.push(`${front}\t${back}`);
        continue;
      }

      const source: ImageSource = card.source === "wikimedia" ? "wikimedia" : "unsplash";
      const meta = getSourceMeta(source, card.authorUrl);
      const safeImgUrl = escapeHtml(sanitizeUrl(card.imageUrl));
      const safeWord = sanitizeAnkiFieldText(card.word);
      const safeTranslation = card.translation ? sanitizeAnkiFieldText(card.translation) : "";
      const safeAuthor = sanitizeAnkiFieldText(card.authorName || "Fotógrafo");
      const safeAuthorUrl = escapeHtml(meta.authorUrl);
      const safeSourceUrl = escapeHtml(meta.sourceUrl);
      const safeSourceName = escapeHtml(meta.sourceName);

      const front = `<img src="${safeImgUrl}">`;
      const creditHtml = `Foto de <a href="${safeAuthorUrl}">${safeAuthor}</a> no <a href="${safeSourceUrl}">${safeSourceName}</a>`;
      const backParts = [safeWord];
      if (safeTranslation) backParts.push(safeTranslation);
      backParts.push(creditHtml);

      lines.push(`${front}\t${backParts.join("<br>")}`);
    }
    return lines.join("\n");
  };

  const handleExportAnki = () => {
    if (visibleListCards.length === 0) {
      setListAlert({ message: "Não há cartões neste arquivo para exportar.", type: "error" });
      return;
    }

    const dateTag = new Date().toISOString().slice(0, 10);
    const activeDeckName =
      safeListDeckFilter === "all" ? "" : deckNameById.get(safeListDeckFilter) || "arquivo";
    const fileName =
      safeListDeckFilter === "all"
        ? `flashcards-anki-${dateTag}.txt`
        : `flashcards-anki-${slugifyFileName(activeDeckName)}-${dateTag}.txt`;

    downloadFile(fileName, buildAnkiTxtContent(visibleListCards), "text/plain;charset=utf-8");
    setListAlert({
      message:
        safeListDeckFilter === "all"
          ? `Arquivo do Anki exportado com ${visibleListCards.length} cartão(ões).`
          : `Arquivo "${activeDeckName}" exportado para o Anki com ${visibleListCards.length} cartão(ões).`,
      type: "success",
    });
  };

  const handleExportSeparatedFiles = () => {
    const nonEmptyDecks = decks
      .map((deck) => ({
        deck,
        deckCards: cards.filter((c) => getCardDeckId(c, validDeckIdSet) === deck.id),
      }))
      .filter((entry) => entry.deckCards.length > 0);

    if (nonEmptyDecks.length === 0) {
      setListAlert({ message: "Não há cartões para exportar.", type: "error" });
      return;
    }

    const dateTag = new Date().toISOString().slice(0, 10);
    nonEmptyDecks.forEach((entry, idx) => {
      window.setTimeout(() => {
        downloadFile(
          `flashcards-anki-${slugifyFileName(entry.deck.name)}-${dateTag}.txt`,
          buildAnkiTxtContent(entry.deckCards),
          "text/plain;charset=utf-8"
        );
      }, idx * 250);
    });

    setListAlert({
      message: `${nonEmptyDecks.length} arquivo(s) separado(s) exportado(s) para o Anki.`,
      type: "success",
    });
  };

  const handleExportJson = () => {
    if (cards.length === 0) {
      setListAlert({ message: "Não há cartões para fazer backup.", type: "error" });
      return;
    }
    const payload = {
      app: "flashcards-ingles-anki",
      exportedAt: new Date().toISOString(),
      decks,
      cards,
      profile,
    };
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadFile(
      `flashcards-backup-${dateTag}.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
    setListAlert({ message: "Backup JSON baixado com sucesso.", type: "success" });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const rawList: unknown[] | null = Array.isArray(parsed)
          ? parsed
          : parsed && Array.isArray(parsed.cards)
            ? parsed.cards
            : null;

        if (!rawList) {
          setListAlert({
            message: "Arquivo JSON inválido: lista de cartões não encontrada.",
            type: "error",
          });
          return;
        }

        const importedDecks =
          parsed && typeof parsed === "object" && "decks" in parsed && Array.isArray(parsed.decks)
            ? parseDecksData(parsed.decks)
            : decks;
        const importedDeckSet = new Set(importedDecks.map((d) => d.id));

        const validCards: Flashcard[] = rawList
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item && typeof item === "object")
          )
          .map((item): Flashcard | null => {
            const rawDeckId =
              typeof item.deckId === "string" && importedDeckSet.has(item.deckId)
                ? item.deckId
                : DEFAULT_DECK_ID;
            if (item.cardType === "text" || (!item.imageUrl && typeof item.frontText === "string")) {
              const front = typeof item.frontText === "string" ? item.frontText.trim() : "";
              const back = typeof item.backText === "string" ? item.backText.trim() : "";
              if (!front || !back) return null;
              const importedLang: VoiceLang =
                item.voiceLang === "en-GB" || item.voiceLang === "pt-BR" ? item.voiceLang : "en-US";
              return {
                id: String(item.id || generateCardId()),
                deckId: rawDeckId,
                cardType: "text",
                word: front,
                frontText: front,
                backText: back,
                voiceLang: importedLang,
                srs: parseSrsData(item.srs),
                createdAt: item.createdAt ? String(item.createdAt) : new Date().toISOString(),
              };
            }
            const wordVal = typeof item.word === "string" ? item.word.trim() : "";
            const imgVal = typeof item.imageUrl === "string" ? sanitizeUrl(item.imageUrl) : "";
            if (!wordVal || !imgVal) return null;
            const source: ImageSource = item.source === "wikimedia" ? "wikimedia" : "unsplash";
            return {
              id: String(item.id || generateCardId()),
              deckId: rawDeckId,
              cardType: "image",
              word: wordVal,
              translation: typeof item.translation === "string" ? item.translation.trim() : undefined,
              imageUrl: imgVal,
              authorName: item.authorName ? String(item.authorName).trim() : "Fotógrafo",
              authorUrl: buildAttributionUrl(
                typeof item.authorUrl === "string" ? item.authorUrl : undefined,
                source
              ),
              source,
              srs: parseSrsData(item.srs),
              createdAt: item.createdAt ? String(item.createdAt) : new Date().toISOString(),
            };
          })
          .filter((item): item is Flashcard => item !== null);

        if (validCards.length === 0) {
          setListAlert({
            message: "Nenhum cartão válido encontrado no arquivo JSON.",
            type: "error",
          });
          return;
        }

        if (parsed && typeof parsed === "object" && "decks" in parsed && Array.isArray(parsed.decks)) {
          writeDecksToStore(importedDecks);
        }
        saveDeck(validCards);
        if (parsed && typeof parsed === "object" && "profile" in parsed && parsed.profile) {
          saveProfile(parseProfileData(parsed.profile));
        }
        const now = Date.now();
        setReferenceNowMs(now);
        const filteredForStudy =
          safeStudyDeckFilter === "all"
            ? validCards
            : validCards.filter((c) => getCardDeckId(c, importedDeckSet) === safeStudyDeckFilter);
        setStudyQueue(buildStudyQueue(filteredForStudy, now, studyFilter));
        setStudyIndex(0);
        setIsFlipped(false);
        setListAlert({
          message: `${validCards.length} cartão(ões) restaurado(s) do backup JSON.`,
          type: "success",
        });
      } catch {
        setListAlert({
          message: "Não foi possível ler o arquivo JSON. Verifique se o formato está correto.",
          type: "error",
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const cardById = new Map(cards.map((c) => [c.id, c]));
  const activeQueueIds = studyQueue.filter((id) => cardById.has(id));
  const safeStudyIndex =
    activeQueueIds.length > 0 ? Math.min(studyIndex, activeQueueIds.length - 1) : 0;
  const currentCard =
    activeQueueIds.length > 0 ? cardById.get(activeQueueIds[safeStudyIndex]) || null : null;

  const dueCount = studyDeckCards.filter((c) => isCardDue(c, referenceNowMs)).length;
  const hardCount = studyDeckCards.filter((c) => c.srs?.level === "dificil").length;
  const goodCount = studyDeckCards.filter((c) => c.srs?.level === "bom").length;
  const greatCount = studyDeckCards.filter((c) => c.srs?.level === "otimo").length;
  const newCount = studyDeckCards.filter((c) => !c.srs || c.srs.level === "novo").length;

  const patamarProgress = getPatamarProgress(profile.xp);

  const openProfileEditor = () => {
    setDraftName(profile.name);
    setDraftAvatarUrl(profile.avatarUrl);
    setDraftAvatarCrop(profile.avatarCrop);
    setDraftBannerUrl(profile.bannerUrl);
    setDraftBannerPreset(profile.bannerPreset);
    setProfileAlert(null);
    setIsEditingProfile((prev) => !prev);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const resized = await readAndResizeImageFile(file, 512, 512, 0.86);
      setDraftAvatarUrl(resized);
      setDraftAvatarCrop(DEFAULT_AVATAR_CROP);
      setFailedAvatarUrl(null);
      setProfileAlert(null);
    } catch (err) {
      setProfileAlert({
        message: err instanceof Error ? err.message : "Erro ao carregar foto de perfil.",
        type: "error",
      });
    }
  };

  const handleAvatarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    avatarDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: draftAvatarCrop.x,
      originY: draftAvatarCrop.y,
      boxSize: Math.max(80, rect.width),
    };
  };

  const handleAvatarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = avatarDragRef.current;
    if (!drag || !drag.active) return;
    const deltaXPct = ((e.clientX - drag.startX) / drag.boxSize) * 100;
    const deltaYPct = ((e.clientY - drag.startY) / drag.boxSize) * 100;
    const nextX = Math.max(-50, Math.min(50, Math.round(drag.originX + deltaXPct)));
    const nextY = Math.max(-50, Math.min(50, Math.round(drag.originY + deltaYPct)));
    setDraftAvatarCrop((prev) => ({ ...prev, x: nextX, y: nextY }));
  };

  const handleAvatarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (avatarDragRef.current?.active) {
      avatarDragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const resized = await readAndResizeImageFile(file, 1200, 420, 0.82);
      setDraftBannerUrl(resized);
      setFailedBannerUrl(null);
      setProfileAlert(null);
    } catch (err) {
      setProfileAlert({
        message: err instanceof Error ? err.message : "Erro ao carregar imagem do banner.",
        type: "error",
      });
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim() || "Estudante";
    const cleanAvatar = draftAvatarUrl.trim() ? sanitizeProfileImageSrc(draftAvatarUrl) : "";
    const cleanBanner = draftBannerUrl.trim() ? sanitizeProfileImageSrc(draftBannerUrl) : "";

    if (draftAvatarUrl.trim() && !cleanAvatar) {
      setProfileAlert({ message: "Link da foto de perfil inválido. Use uma URL https:// ou envie do dispositivo.", type: "error" });
      return;
    }
    if (draftBannerUrl.trim() && !cleanBanner) {
      setProfileAlert({ message: "Link do banner inválido. Use uma URL https:// ou envie do dispositivo.", type: "error" });
      return;
    }

    const saved = saveProfile({
      ...profile,
      name: cleanName,
      avatarUrl: cleanAvatar,
      avatarCrop: cleanAvatar ? parseAvatarCrop(draftAvatarCrop) : DEFAULT_AVATAR_CROP,
      bannerUrl: cleanBanner,
      bannerPreset: draftBannerPreset,
    });
    if (saved) {
      setFailedAvatarUrl(null);
      setFailedBannerUrl(null);
      setIsEditingProfile(false);
      setProfileAlert(null);
    }
  };

  const initStudySession = (
    nextFilter: StudyFilter = studyFilter,
    customCards: Flashcard[] = cards,
    nextDeckFilter: string = safeStudyDeckFilter
  ) => {
    stopSpeaking();
    const now = Date.now();
    setReferenceNowMs(now);
    setStudyFilter(nextFilter);
    setStudyDeckFilter(nextDeckFilter);
    const filteredCards =
      nextDeckFilter === "all"
        ? customCards
        : customCards.filter((c) => getCardDeckId(c, validDeckIdSet) === nextDeckFilter);
    setStudyQueue(buildStudyQueue(filteredCards, now, nextFilter));
    setStudyIndex(0);
    setIsFlipped(false);
    setStudyError(null);
    setStudyNotice(null);
  };

  const handleRateCard = (rating: SrsRating) => {
    if (!currentCard) return;
    stopSpeaking();
    setStudyError(null);
    const now = getNowMs();
    setReferenceNowMs(now);

    const nextSrs = calculateNextSrs(currentCard.srs, rating, now);
    const updatedCards = cards.map((c) =>
      c.id === currentCard.id ? { ...c, srs: nextSrs } : c
    );
    saveDeck(updatedCards);

    const nextQueue = [...activeQueueIds];
    const currentPos = Math.min(studyIndex, Math.max(0, nextQueue.length - 1));
    const [ratedId] = nextQueue.splice(currentPos, 1);

    if (rating === "dificil" && ratedId) {
      const insertPos = Math.min(nextQueue.length, currentPos + 2);
      nextQueue.splice(insertPos, 0, ratedId);
      setStudyNotice("Marcado como Difícil: este cartão vai aparecer novamente em breve.");
    } else if (rating === "bom") {
      setStudyNotice(`Marcado como Bom: próxima revisão em ${formatIntervalLabel(nextSrs.intervalDays)}.`);
    } else {
      const prevPatamar = patamarProgress.current;
      const nextXp = profile.xp + XP_PER_OTIMO;
      const nextPatamar = getPatamarProgress(nextXp).current;
      saveProfile({ ...profile, xp: nextXp });

      if (nextPatamar.level > prevPatamar.level) {
        setStudyNotice(
          `Novo patamar liberado: ${nextPatamar.name} (Nível ${nextPatamar.level})! +${XP_PER_OTIMO} XP ganhos.`
        );
      } else {
        setStudyNotice(
          `Ótimo! +${XP_PER_OTIMO} XP ganhos · Próxima revisão em ${formatIntervalLabel(nextSrs.intervalDays)}.`
        );
      }
    }

    setStudyQueue(nextQueue);
    if (nextQueue.length === 0) {
      setStudyIndex(0);
    } else if (currentPos >= nextQueue.length) {
      setStudyIndex(0);
    } else {
      setStudyIndex(currentPos);
    }
    setIsFlipped(false);
  };

  const activeBannerUrl =
    profile.bannerUrl && profile.bannerUrl !== failedBannerUrl ? profile.bannerUrl : "";
  const activeAvatarUrl =
    profile.avatarUrl && profile.avatarUrl !== failedAvatarUrl ? profile.avatarUrl : "";
  const avatarInitial = profile.name.trim().charAt(0).toUpperCase() || "E";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased">
      <main className="mx-auto w-full max-w-5xl px-3 py-4 pb-16 sm:px-6 sm:py-6">
        <header className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Flashcards com Imagens</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Busque imagens em português, estude por níveis e exporte para o Anki
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
          </div>
        </header>

        <nav
          role="tablist"
          aria-label="Navegação principal"
          className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:mb-5 sm:gap-2 sm:p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "create"}
            onClick={() => setActiveTab("create")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-2 sm:px-3 sm:text-sm ${
              activeTab === "create"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">Criar cartão</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "study"}
            onClick={() => {
              setActiveTab("study");
              initStudySession(studyFilter);
              if (isOnline && cards.length > 0) {
                void handleCacheDeckOffline(cards, profile);
              }
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-2 sm:px-3 sm:text-sm ${
              activeTab === "study"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="truncate tabular-nums">Estudar ({cards.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "list"}
            onClick={() => {
              setReferenceNowMs(Date.now());
              setActiveTab("list");
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-2 sm:px-3 sm:text-sm ${
              activeTab === "list"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="truncate tabular-nums">Cartões ({cards.length})</span>
          </button>
        </nav>

        {/* Criar Cartão */}
        {activeTab === "create" && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-bold">Novo cartão</h2>

              <div
                role="group"
                aria-label="Tipo de cartão"
                className="grid w-full grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-950 sm:w-auto"
              >
                <button
                  type="button"
                  aria-pressed={createMode === "image"}
                  onClick={() => {
                    setCreateMode("image");
                    setSaveAlert(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    createMode === "image"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Com imagem</span>
                </button>

                <button
                  type="button"
                  aria-pressed={createMode === "text"}
                  onClick={() => {
                    setCreateMode("text");
                    setSaveAlert(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    createMode === "text"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Com caixa de texto</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveCard} noValidate>
              {/* Escolha do Arquivo / Baralho de destino */}
              <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <label
                    htmlFor="create-deck-select"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm"
                  >
                    <Folder className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Arquivo de destino deste cartão:</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="create-deck-select"
                      value={safeCreateDeckId}
                      onChange={(e) => setCreateDeckId(e.target.value)}
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:flex-initial sm:text-sm"
                    >
                      {decks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCreateDeck((prev) => !prev);
                        setNewCreateDeckName("");
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <FolderPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Novo arquivo</span>
                    </button>
                  </div>
                </div>

                {isAddingCreateDeck && (
                  <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800 sm:flex-row">
                    <input
                      type="text"
                      maxLength={40}
                      value={newCreateDeckName}
                      onChange={(e) => setNewCreateDeckName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleCreateDeck(newCreateDeckName, "create");
                        }
                      }}
                      placeholder="Ex.: Viagem, Verbos, Trabalho..."
                      aria-label="Nome do novo arquivo"
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleCreateDeck(newCreateDeckName, "create")}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
                      >
                        Criar arquivo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingCreateDeck(false);
                          setNewCreateDeckName("");
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {createMode === "image" ? (
                <>
                  <div className="mb-3 flex flex-col gap-2">
                    <label htmlFor="word-input" className="text-sm font-semibold">
                      Palavra em português
                    </label>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        ref={wordInputRef}
                        id="word-input"
                        type="text"
                        value={word}
                        onChange={(e) => setWord(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSearch();
                          }
                        }}
                        placeholder="Ex.: maçã, cadeira, farol, montanha"
                        autoComplete="off"
                        className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={handleSearch}
                        disabled={searching}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        {searching ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Buscando...</span>
                          </>
                        ) : (
                          <>
                            <Search className="h-4 w-4" />
                            <span>Buscar imagens</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {searchAlert && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`mt-3 rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                        searchAlert.type === "error"
                          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                          : searchAlert.type === "success"
                            ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/50 dark:bg-green-950/50 dark:text-green-300"
                            : "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/50 dark:text-blue-300"
                      }`}
                    >
                      {searchAlert.message}
                    </div>
                  )}

                  {searchResults.length > 0 && (
                    <div
                      role="group"
                      aria-label="Resultados de imagens"
                      className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                    >
                      {searchResults.map((photo, index) => {
                        const isSelected = selectedPhoto?.id === photo.id;
                        return (
                          <button
                            key={photo.id || index}
                            ref={(el) => {
                              thumbRefs.current[index] = el;
                            }}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={`Selecionar imagem ${index + 1} de ${searchResults.length}, foto de ${photo.authorName}`}
                            onClick={() => {
                              setSelectedPhoto(photo);
                              setSaveAlert(null);
                            }}
                            onKeyDown={(e) => handleThumbKeyDown(e, index)}
                            className={`group relative aspect-[4/3] min-h-[44px] overflow-hidden rounded-lg border-[3px] bg-slate-100 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-slate-800 ${
                              isSelected
                                ? "border-blue-600 ring-4 ring-blue-500/20"
                                : "border-transparent hover:border-slate-400"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.imageUrl}
                              alt={photo.alt || "Miniatura"}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                            {isSelected && (
                              <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-xs font-bold text-white shadow">
                                <Check className="h-3 w-3" />
                                Selecionada
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedPhoto && (
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                      <Attribution
                        authorName={selectedPhoto.authorName}
                        authorUrl={selectedPhoto.authorUrl}
                        source={selectedPhoto.source}
                      />
                    </p>
                  )}
                </>
              ) : (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="front-text-input" className="text-sm font-semibold">
                      Frente do cartão
                    </label>
                    <textarea
                      ref={frontTextRef}
                      id="front-text-input"
                      rows={3}
                      value={frontText}
                      onChange={(e) => setFrontText(e.target.value)}
                      placeholder="Digite a pergunta, palavra ou frase da frente..."
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="back-text-input" className="text-sm font-semibold">
                        Verso do cartão
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="voice-lang-select" className="sr-only">
                          Idioma da pronúncia
                        </label>
                        <select
                          id="voice-lang-select"
                          value={voiceLang}
                          onChange={(e) => setVoiceLang(e.target.value as VoiceLang)}
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="en-US">Voz: Inglês (EUA)</option>
                          <option value="en-GB">Voz: Inglês (RU)</option>
                          <option value="pt-BR">Voz: Português</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            setSaveAlert(null);
                            speakText(backText, voiceLang, (msg) => {
                              setSaveAlert({ message: msg, type: "error" });
                              backTextRef.current?.focus();
                            });
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span>{isSpeaking ? "Falando..." : "Ouvir pronúncia"}</span>
                        </button>
                      </div>
                    </div>

                    <textarea
                      ref={backTextRef}
                      id="back-text-input"
                      rows={4}
                      value={backText}
                      onChange={(e) => setBackText(e.target.value)}
                      placeholder="Digite a palavra ou frase em inglês para ouvir a pronúncia no verso..."
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {createMode === "text"
                    ? "Preencha a frente e o verso em texto e salve o cartão."
                    : selectedPhoto
                      ? 'Imagem selecionada. Clique em "Salvar cartão".'
                      : "Busque e selecione 1 imagem para a frente do cartão."}
                </span>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Salvar cartão
                </button>
              </div>

              {saveAlert && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mt-3 rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                    saveAlert.type === "error"
                      ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                      : "border-green-200 bg-green-50 text-green-700 dark:border-green-900/50 dark:bg-green-950/50 dark:text-green-300"
                  }`}
                >
                  {saveAlert.message}
                </div>
              )}
            </form>
          </section>
        )}

        {/* Modo de Estudo */}
        {activeTab === "study" && (
          <div className="flex flex-col gap-4 sm:gap-5">
            {/* Banner Personalizável + Foto de Perfil + Barra de XP e Patamares */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              {/* Banner */}
              <div className={`relative h-28 w-full sm:h-36 ${getBannerPresetClass(profile.bannerPreset)}`}>
                {activeBannerUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={activeBannerUrl}
                    alt="Banner do perfil de estudos"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedBannerUrl(profile.bannerUrl)}
                    className="h-full w-full object-cover"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
                />

                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="absolute right-3 bottom-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-slate-950/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Palette className="h-3.5 w-3.5 shrink-0" />
                  <span>{isEditingProfile ? "Fechar edição" : "Personalizar"}</span>
                </button>
              </div>

              {/* Avatar circular + Nome + Barra de XP */}
              <div className="px-4 pb-4 sm:px-6 sm:pb-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-end gap-3.5">
                    <button
                      type="button"
                      onClick={openProfileEditor}
                      aria-label="Personalizar foto de perfil e banner"
                      className="group relative -mt-10 h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-white bg-slate-200 shadow-md transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-900 dark:bg-slate-800 sm:-mt-12 sm:h-24 sm:w-24"
                    >
                      {activeAvatarUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={activeAvatarUrl}
                          alt={`Foto de perfil de ${profile.name}`}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedAvatarUrl(profile.avatarUrl)}
                          style={{
                            transform: `translate(${profile.avatarCrop.x}%, ${profile.avatarCrop.y}%) scale(${profile.avatarCrop.zoom})`,
                            transformOrigin: "center center",
                          }}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-blue-600 text-2xl font-bold text-white sm:text-3xl">
                          {avatarInitial || <User className="h-8 w-8" />}
                        </div>
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="h-5 w-5" />
                      </span>
                    </button>

                    <div className="min-w-0 pt-1">
                      <h2 className="truncate text-lg font-bold tracking-tight sm:text-xl">
                        {profile.name}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                          <PatamarIcon level={patamarProgress.current.level} className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Patamar {patamarProgress.current.level}: {patamarProgress.current.name}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold tabular-nums">{patamarProgress.safeXp} XP</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-expanded={showPatamares}
                    onClick={() => setShowPatamares((prev) => !prev)}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:w-auto"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-500" />
                    <span>Patamares ({patamarProgress.current.level}/{PATAMARES.length})</span>
                    {showPatamares ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Barra de XP */}
                <div className="mt-4">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Cada cartão marcado como <strong className="text-emerald-700 dark:text-emerald-400">Ótimo</strong> dá +{XP_PER_OTIMO} XP
                    </span>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {patamarProgress.next
                        ? `Faltam ${patamarProgress.xpRemaining} XP para ${patamarProgress.next.name}`
                        : "Patamar máximo alcançado!"}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Progresso de XP para o próximo patamar"
                    aria-valuenow={patamarProgress.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-[width] duration-300 motion-reduce:transition-none"
                      style={{ width: `${patamarProgress.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Painel de Patamares */}
                {showPatamares && (
                  <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-sm font-bold">Patamares de Estudo</h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Total: {patamarProgress.safeXp} XP
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {PATAMARES.map((tier) => {
                        const unlocked = patamarProgress.safeXp >= tier.minXp;
                        const isCurrent = patamarProgress.current.id === tier.id;
                        return (
                          <div
                            key={tier.id}
                            className={`rounded-lg border p-3 text-xs transition-colors ${
                              isCurrent
                                ? "border-blue-500 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40"
                                : unlocked
                                  ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                                  : "border-slate-200 bg-slate-50 opacity-75 dark:border-slate-800 dark:bg-slate-950"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                                <PatamarIcon
                                  level={tier.level}
                                  className={`h-4 w-4 shrink-0 ${
                                    unlocked
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-slate-400"
                                  }`}
                                />
                                <span>{tier.level}. {tier.name}</span>
                              </span>
                              {unlocked ? (
                                <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                              {tier.description}
                            </p>
                            <p className="mt-1.5 font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                              {unlocked ? `Liberado (${tier.minXp} XP)` : `Requer ${tier.minXp} XP`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Editor Inline de Perfil e Banner */}
                {isEditingProfile && (
                  <form
                    onSubmit={handleSaveProfile}
                    className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold">Personalizar perfil e banner</h3>
                      <button
                        type="button"
                        onClick={() => setIsEditingProfile(false)}
                        aria-label="Fechar edição de perfil"
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {/* Nome + Foto de Perfil */}
                      <div className="flex flex-col gap-3">
                        <div>
                          <label htmlFor="profile-name-input" className="mb-1 block text-xs font-semibold">
                            Seu nome ou apelido
                          </label>
                          <input
                            id="profile-name-input"
                            type="text"
                            maxLength={40}
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            placeholder="Ex.: Ana, Estudante..."
                            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>

                        <div>
                          <span className="mb-1 block text-xs font-semibold">Foto de perfil (bolinha)</span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => avatarFileInputRef.current?.click()}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <span>Enviar foto</span>
                            </button>
                            {draftAvatarUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDraftAvatarUrl("");
                                  setDraftAvatarCrop(DEFAULT_AVATAR_CROP);
                                }}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Remover foto</span>
                              </button>
                            )}
                            <input
                              ref={avatarFileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleAvatarFileChange}
                              className="hidden"
                            />
                          </div>
                          <input
                            type="url"
                            value={draftAvatarUrl.startsWith("data:") ? "" : draftAvatarUrl}
                            onChange={(e) => {
                              setDraftAvatarUrl(e.target.value);
                              setFailedAvatarUrl(null);
                            }}
                            placeholder={
                              draftAvatarUrl.startsWith("data:")
                                ? "Foto enviada do aparelho (ou cole um link https://)"
                                : "Ou cole o link (URL) da foto de perfil"
                            }
                            aria-label="Link da foto de perfil"
                            className="mt-2 min-h-[40px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />

                          {sanitizeProfileImageSrc(draftAvatarUrl) && (
                            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                  <Move className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                  <span>Ajustar foto dentro da bolinha</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setDraftAvatarCrop(DEFAULT_AVATAR_CROP)}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Centralizar</span>
                                </button>
                              </div>

                              <div className="flex flex-col items-center gap-3 sm:flex-row">
                                <div className="flex flex-col items-center gap-1">
                                  <div
                                    onPointerDown={handleAvatarPointerDown}
                                    onPointerMove={handleAvatarPointerMove}
                                    onPointerUp={handleAvatarPointerUp}
                                    onPointerCancel={handleAvatarPointerUp}
                                    title="Arraste para posicionar a foto"
                                    className="relative h-24 w-24 shrink-0 cursor-grab touch-none overflow-hidden rounded-full border-4 border-white bg-slate-200 shadow-sm active:cursor-grabbing dark:border-slate-800 dark:bg-slate-800 sm:h-28 sm:w-28"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={sanitizeProfileImageSrc(draftAvatarUrl)}
                                      alt="Pré-visualização da foto de perfil"
                                      referrerPolicy="no-referrer"
                                      draggable={false}
                                      style={{
                                        transform: `translate(${draftAvatarCrop.x}%, ${draftAvatarCrop.y}%) scale(${draftAvatarCrop.zoom})`,
                                        transformOrigin: "center center",
                                      }}
                                      className="pointer-events-none h-full w-full select-none object-cover"
                                    />
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Arraste a foto
                                  </span>
                                </div>

                                <div className="w-full flex-1 space-y-2.5">
                                  <div>
                                    <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                      <label htmlFor="avatar-zoom-range">Zoom</label>
                                      <span className="tabular-nums font-semibold">
                                        {Math.round(draftAvatarCrop.zoom * 100)}%
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        aria-label="Diminuir zoom da foto"
                                        onClick={() =>
                                          setDraftAvatarCrop((prev) => ({
                                            ...prev,
                                            zoom: Math.max(1, Number((prev.zoom - 0.1).toFixed(2))),
                                          }))
                                        }
                                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                      >
                                        <ZoomOut className="h-3.5 w-3.5" />
                                      </button>
                                      <input
                                        id="avatar-zoom-range"
                                        type="range"
                                        min={1}
                                        max={2.8}
                                        step={0.05}
                                        value={draftAvatarCrop.zoom}
                                        onChange={(e) =>
                                          setDraftAvatarCrop((prev) => ({
                                            ...prev,
                                            zoom: Number(e.target.value),
                                          }))
                                        }
                                        className="h-2 w-full cursor-pointer accent-blue-600"
                                      />
                                      <button
                                        type="button"
                                        aria-label="Aumentar zoom da foto"
                                        onClick={() =>
                                          setDraftAvatarCrop((prev) => ({
                                            ...prev,
                                            zoom: Math.min(2.8, Number((prev.zoom + 0.1).toFixed(2))),
                                          }))
                                        }
                                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                      >
                                        <ZoomIn className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                        <label htmlFor="avatar-x-range">Lados</label>
                                        <span className="tabular-nums">{draftAvatarCrop.x}%</span>
                                      </div>
                                      <input
                                        id="avatar-x-range"
                                        type="range"
                                        min={-50}
                                        max={50}
                                        step={1}
                                        value={draftAvatarCrop.x}
                                        onChange={(e) =>
                                          setDraftAvatarCrop((prev) => ({
                                            ...prev,
                                            x: Number(e.target.value),
                                          }))
                                        }
                                        className="h-2 w-full cursor-pointer accent-blue-600"
                                      />
                                    </div>

                                    <div>
                                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                        <label htmlFor="avatar-y-range">Altura</label>
                                        <span className="tabular-nums">{draftAvatarCrop.y}%</span>
                                      </div>
                                      <input
                                        id="avatar-y-range"
                                        type="range"
                                        min={-50}
                                        max={50}
                                        step={1}
                                        value={draftAvatarCrop.y}
                                        onChange={(e) =>
                                          setDraftAvatarCrop((prev) => ({
                                            ...prev,
                                            y: Number(e.target.value),
                                          }))
                                        }
                                        className="h-2 w-full cursor-pointer accent-blue-600"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Banner */}
                      <div className="flex flex-col gap-3">
                        <div>
                          <span className="mb-1.5 block text-xs font-semibold">Cor ou tema do banner</span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {BANNER_PRESETS.map((preset) => {
                              const selected = draftBannerPreset === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => {
                                    setDraftBannerPreset(preset.id);
                                    setDraftBannerUrl("");
                                  }}
                                  className={`flex min-h-[38px] items-center justify-center rounded-lg px-2 py-1 text-[11px] font-semibold text-white transition-all ${preset.className} ${
                                    selected && !draftBannerUrl
                                      ? "ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-slate-900"
                                      : "opacity-85 hover:opacity-100"
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="mb-1 block text-xs font-semibold">Imagem personalizada no banner</span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => bannerFileInputRef.current?.click()}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                            >
                              <ImagePlus className="h-3.5 w-3.5" />
                              <span>Enviar imagem</span>
                            </button>
                            {draftBannerUrl && (
                              <button
                                type="button"
                                onClick={() => setDraftBannerUrl("")}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Usar cor</span>
                              </button>
                            )}
                            <input
                              ref={bannerFileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleBannerFileChange}
                              className="hidden"
                            />
                          </div>
                          <input
                            type="url"
                            value={draftBannerUrl.startsWith("data:") ? "" : draftBannerUrl}
                            onChange={(e) => setDraftBannerUrl(e.target.value)}
                            placeholder={
                              draftBannerUrl.startsWith("data:")
                                ? "Banner enviado do aparelho (ou cole um link https://)"
                                : "Ou cole o link (URL) da imagem de banner"
                            }
                            aria-label="Link da imagem do banner"
                            className="mt-2 min-h-[40px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    </div>

                    {profileAlert && (
                      <div
                        role="status"
                        className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                      >
                        {profileAlert.message}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingProfile(false)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Salvar personalização
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>

            {/* Cartões em Estudo */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold">Modo de estudo</h2>
                  {currentCard && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span
                        className={`text-xs font-bold ${
                          currentCard.srs?.level === "dificil"
                            ? "text-red-600 dark:text-red-400"
                            : currentCard.srs?.level === "bom"
                              ? "text-blue-600 dark:text-blue-400"
                              : currentCard.srs?.level === "otimo"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        Nível: {getLevelBadgeMeta(currentCard.srs?.level ?? "novo").label}
                      </span>
                    </>
                  )}
                </div>
                <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400 sm:text-sm">
                  {activeQueueIds.length > 0
                    ? `Cartão ${safeStudyIndex + 1} de ${activeQueueIds.length}`
                    : `0 pendentes de ${cards.length}`}
                </span>
              </div>

              {cards.length > 0 && (
                <div className="mb-3 flex flex-col gap-2">
                  {decks.length > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                      <label
                        htmlFor="study-deck-filter"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        <Folder className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Estudar arquivo:</span>
                      </label>
                      <select
                        id="study-deck-filter"
                        value={safeStudyDeckFilter}
                        onChange={(e) => initStudySession(studyFilter, cards, e.target.value)}
                        className="min-h-[36px] rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value="all">Todos os arquivos ({cards.length})</option>
                        {decks.map((deck) => {
                          const count = cards.filter(
                            (c) => getCardDeckId(c, validDeckIdSet) === deck.id
                          ).length;
                          return (
                            <option key={deck.id} value={deck.id}>
                              {deck.name} ({count})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div
                    role="group"
                    aria-label="Filtrar estudo por nível"
                    className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <button
                      type="button"
                      aria-pressed={studyFilter === "due"}
                      onClick={() => initStudySession("due")}
                      className={`min-h-[40px] truncate rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-xs ${
                        studyFilter === "due"
                          ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                      }`}
                    >
                      Pendentes ({dueCount})
                    </button>
                    <button
                      type="button"
                      aria-pressed={studyFilter === "dificil"}
                      onClick={() => initStudySession("dificil")}
                      className={`min-h-[40px] truncate rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-xs ${
                        studyFilter === "dificil"
                          ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                      }`}
                    >
                      Só Difíceis ({hardCount})
                    </button>
                    <button
                      type="button"
                      aria-pressed={studyFilter === "all"}
                      onClick={() => initStudySession("all")}
                      className={`min-h-[40px] truncate rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-xs ${
                        studyFilter === "all"
                          ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                      }`}
                    >
                      Todos ({studyDeckCards.length})
                    </button>
                  </div>
                </div>
              )}

              {cards.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                  {!isOnline ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                      <WifiOff className="h-3.5 w-3.5 shrink-0" />
                      <span>Estudo offline ativo — níveis, XP e cartões salvos no aparelho.</span>
                    </span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        {offlineCacheStatus === "ready" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        )}
                        <span>
                          {offlineCacheStatus === "caching"
                            ? "Salvando imagens dos cartões para estudo offline..."
                            : offlineCacheStatus === "ready"
                              ? offlineCacheCount > 0
                                ? `${offlineCacheCount} imagem(ns) salva(s) para estudar offline`
                                : "Cartões prontos para estudar offline"
                              : offlineCacheStatus === "partial"
                                ? `${offlineCacheCount} imagem(ns) salva(s) offline (algumas não puderam ser baixadas)`
                                : "Salve as imagens no navegador para estudar mesmo sem internet"}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={offlineCacheStatus === "caching"}
                        onClick={() => void handleCacheDeckOffline(cards, profile)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3 w-3 shrink-0" />
                        <span>
                          {offlineCacheStatus === "caching"
                            ? "Salvando..."
                            : offlineCacheStatus === "ready"
                              ? "Atualizar offline"
                              : "Preparar offline"}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {studyNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-3 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/50 dark:text-blue-300"
                >
                  {studyNotice}
                </div>
              )}

              {cards.length === 0 ? (
                <div className="py-10 text-center text-slate-600 dark:text-slate-400">
                  <p className="mb-4">Você ainda não tem cartões salvos para estudar.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("create");
                      window.setTimeout(() => wordInputRef.current?.focus(), 0);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Criar primeiro cartão
                  </button>
                </div>
              ) : !currentCard ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-950 sm:px-6 sm:py-10">
                  <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-lg font-bold">
                    {studyFilter === "dificil"
                      ? "Nenhum cartão marcado como Difícil no momento!"
                      : "Sessão concluída!"}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    {studyFilter === "dificil"
                      ? "Os cartões que você marcar como Difícil aparecerão aqui para revisão frequente."
                      : "Você revisou todos os cartões pendentes. Cartões marcados como Bom ou Ótimo voltam conforme o intervalo."}
                  </p>

                  <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                      <div className="font-bold tabular-nums text-slate-800 dark:text-slate-200">{newCount}</div>
                      <div className="text-slate-500">Novos</div>
                    </div>
                    <div className="rounded-lg border border-red-200 bg-red-50 p-2 dark:border-red-900/40 dark:bg-red-950/30">
                      <div className="font-bold tabular-nums text-red-700 dark:text-red-300">{hardCount}</div>
                      <div className="text-red-600/80 dark:text-red-400/80">Difícil</div>
                    </div>
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-2 dark:border-blue-900/40 dark:bg-blue-950/30">
                      <div className="font-bold tabular-nums text-blue-700 dark:text-blue-300">{goodCount}</div>
                      <div className="text-blue-600/80 dark:text-blue-400/80">Bom</div>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 dark:border-emerald-900/40 dark:bg-emerald-950/30">
                      <div className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{greatCount}</div>
                      <div className="text-emerald-600/80 dark:text-emerald-400/80">Ótimo</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => initStudySession("all")}
                    className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Estudar todos os cartões novamente</span>
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setIsFlipped((prev) => !prev)}
                    aria-live="polite"
                    aria-label="Cartão de estudo. Clique ou pressione Enter para virar."
                    className="flex min-h-[250px] w-full cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center transition-colors hover:border-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-950 sm:min-h-[340px] sm:p-8"
                  >
                    {isTextCard(currentCard) ? (
                      <>
                        <p className="w-full max-w-[540px] whitespace-pre-wrap break-words text-xl font-bold tracking-tight sm:text-3xl">
                          {currentCard.frontText || currentCard.word}
                        </p>

                        {isFlipped && (
                          <div className="w-full max-w-[540px] border-t border-slate-200 pt-4 dark:border-slate-800">
                            <p className="whitespace-pre-wrap break-words text-base text-slate-700 dark:text-slate-300 sm:text-xl">
                              {currentCard.backText || currentCard.translation}
                            </p>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="aspect-[4/3] w-full max-w-[460px] overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800 lg:max-w-[520px]">
                          {currentCard.imageUrl && failedStudyImageUrl !== currentCard.imageUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={currentCard.imageUrl}
                              alt="Imagem do flashcard"
                              referrerPolicy="no-referrer"
                              onError={() => setFailedStudyImageUrl(currentCard.imageUrl || null)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-slate-500 dark:text-slate-400">
                              <WifiOff className="h-7 w-7" />
                              <p className="text-xs font-medium sm:text-sm">
                                Imagem indisponível offline. Toque em &quot;Virar&quot; para ver a palavra.
                              </p>
                            </div>
                          )}
                        </div>

                        {isFlipped && (
                          <div className="w-full max-w-[520px] border-t border-slate-200 pt-3 dark:border-slate-800">
                            <p className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
                              {currentCard.word}
                            </p>
                            {currentCard.translation && (
                              <p className="mt-1 break-words text-base text-slate-600 dark:text-slate-400 sm:text-lg">
                                {currentCard.translation}
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </button>

                  {isFlipped && (
                    <div className="mt-3 flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStudyError(null);
                          const textToSpeak = isTextCard(currentCard)
                            ? currentCard.backText || currentCard.word
                            : currentCard.word;
                          speakText(textToSpeak, currentCard.voiceLang || "en-US", (msg) =>
                            setStudyError(msg)
                          );
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                      >
                        <Volume2 className="h-4 w-4" />
                        <span>{isSpeaking ? "Falando..." : "Ouvir pronúncia"}</span>
                      </button>
                      {studyError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{studyError}</p>
                      )}
                    </div>
                  )}

                  {!isTextCard(currentCard) && currentCard.authorName && (
                    <p className="mt-2.5 text-center text-xs text-slate-600 dark:text-slate-400">
                      <Attribution
                        authorName={currentCard.authorName}
                        authorUrl={currentCard.authorUrl}
                        source={currentCard.source || "unsplash"}
                      />
                    </p>
                  )}

                  {isFlipped ? (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                      <p className="mb-2.5 text-center text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Como foi este cartão? Escolha o nível para definir quando ele volta:
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleRateCard("dificil")}
                          className="flex min-h-[54px] flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 px-1.5 py-2 text-red-700 transition-colors hover:bg-red-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-600 dark:hover:text-white sm:px-3"
                        >
                          <span className="text-xs font-bold sm:text-sm">Difícil</span>
                          <span className="text-[10px] opacity-85 sm:text-[11px]">
                            {previewNextInterval(currentCard.srs, "dificil")}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRateCard("bom")}
                          className="flex min-h-[54px] flex-col items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-1.5 py-2 text-blue-700 transition-colors hover:bg-blue-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white sm:px-3"
                        >
                          <span className="text-xs font-bold sm:text-sm">Bom</span>
                          <span className="text-[10px] opacity-85 sm:text-[11px]">
                            {previewNextInterval(currentCard.srs, "bom")}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRateCard("otimo")}
                          className="flex min-h-[54px] flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-2 text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white sm:px-3"
                        >
                          <span className="text-xs font-bold sm:text-sm">Ótimo</span>
                          <span className="text-[10px] opacity-90 sm:text-[11px]">
                            {previewNextInterval(currentCard.srs, "otimo")} · +{XP_PER_OTIMO} XP
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                      {isTextCard(currentCard)
                        ? 'Clique no cartão ou use "Virar" para ver a resposta e escolher o nível.'
                        : 'Clique no cartão ou use "Virar" para ver a palavra e escolher o nível.'}
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
                    <button
                      type="button"
                      disabled={safeStudyIndex === 0}
                      onClick={() => {
                        stopSpeaking();
                        setStudyError(null);
                        setStudyNotice(null);
                        setStudyIndex((i) => Math.max(0, i - 1));
                        setIsFlipped(false);
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setStudyError(null);
                        setIsFlipped((prev) => !prev);
                      }}
                      className="col-span-2 -order-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:col-span-1 sm:order-none"
                    >
                      <RotateCw className="h-4 w-4" />
                      <span>
                        {isFlipped
                          ? isTextCard(currentCard)
                            ? "Mostrar só frente"
                            : "Mostrar só imagem"
                          : "Virar"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={safeStudyIndex >= activeQueueIds.length - 1}
                      onClick={() => {
                        stopSpeaking();
                        setStudyError(null);
                        setStudyNotice(null);
                        setStudyIndex((i) => Math.min(activeQueueIds.length - 1, i + 1));
                        setIsFlipped(false);
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <span>Próximo</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Lista e Organização */}
        {activeTab === "list" && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-bold">Seus cartões</h2>

              <button
                type="button"
                aria-pressed={separationMode}
                onClick={() => {
                  setSeparationMode((prev) => !prev);
                  setSelectedCardIds([]);
                  setListAlert(null);
                }}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  separationMode
                    ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                    : "border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                <Split className="h-4 w-4 shrink-0" />
                <span>{separationMode ? "Fechar modo de separação" : "Modo de separação"}</span>
              </button>
            </div>

            {/* Barra de Arquivos / Baralhos Separados */}
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="list-deck-filter"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Folder className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Arquivo exibido:</span>
                  </label>
                  <select
                    id="list-deck-filter"
                    value={safeListDeckFilter}
                    onChange={(e) => {
                      setListDeckFilter(e.target.value);
                      setIsRenamingListDeck(false);
                      setSelectedCardIds([]);
                    }}
                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:text-sm"
                  >
                    <option value="all">Todos os arquivos ({cards.length})</option>
                    {decks.map((deck) => {
                      const count = cards.filter(
                        (c) => getCardDeckId(c, validDeckIdSet) === deck.id
                      ).length;
                      return (
                        <option key={deck.id} value={deck.id}>
                          {deck.name} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingListDeck((prev) => !prev);
                      setIsRenamingListDeck(false);
                      setNewListDeckName("");
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Novo arquivo</span>
                  </button>

                  {safeListDeckFilter !== "all" && safeListDeckFilter !== DEFAULT_DECK_ID && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRenamingListDeck((prev) => !prev);
                          setIsCreatingListDeck(false);
                          setRenameListDeckName(deckNameById.get(safeListDeckFilter) || "");
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Renomear</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDeleteActiveDeck}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-600 dark:hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Excluir arquivo</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isCreatingListDeck && (
                <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800 sm:flex-row">
                  <input
                    type="text"
                    maxLength={40}
                    value={newListDeckName}
                    onChange={(e) => setNewListDeckName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreateDeck(
                          newListDeckName,
                          separationMode ? "separation" : "list"
                        );
                      }
                    }}
                    placeholder="Nome do novo arquivo (ex.: Viagem, Aula 1)..."
                    aria-label="Nome do novo arquivo"
                    className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCreateDeck(
                          newListDeckName,
                          separationMode ? "separation" : "list"
                        )
                      }
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
                    >
                      Criar arquivo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingListDeck(false);
                        setNewListDeckName("");
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {isRenamingListDeck && safeListDeckFilter !== "all" && safeListDeckFilter !== DEFAULT_DECK_ID && (
                <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800 sm:flex-row">
                  <input
                    type="text"
                    maxLength={40}
                    value={renameListDeckName}
                    onChange={(e) => setRenameListDeckName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleRenameActiveDeck();
                      }
                    }}
                    placeholder="Novo nome do arquivo..."
                    aria-label="Novo nome do arquivo"
                    className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleRenameActiveDeck}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
                    >
                      Salvar nome
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRenamingListDeck(false)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Painel do Modo de Separação */}
            {separationMode && (
              <div className="mb-4 rounded-xl border-2 border-blue-500/40 bg-blue-50/70 p-3.5 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <FolderInput className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Separar cartões por arquivo</span>
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        Escolha para qual arquivo vão os cartões selecionados na lista abaixo.
                      </p>
                    </div>
                    <span className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-bold tabular-nums text-white">
                      {selectedCardIds.length} selecionado(s)
                    </span>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label
                      htmlFor="separation-target-deck"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Enviar selecionados para:
                    </label>
                    <select
                      id="separation-target-deck"
                      value={safeSeparationTargetDeckId}
                      onChange={(e) => setSeparationTargetDeckId(e.target.value)}
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:text-sm"
                    >
                      {decks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={selectedCardIds.length === 0}
                      onClick={handleMoveSelectedCards}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                    >
                      <FolderInput className="h-4 w-4 shrink-0" />
                      <span>
                        Mover para &quot;{deckNameById.get(safeSeparationTargetDeckId) || "Geral"}&quot;
                      </span>
                    </button>
                  </div>

                  {visibleListCards.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCardIds(visibleListCards.map((c) => c.id))}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Selecionar todos ({visibleListCards.length})</span>
                      </button>
                      {selectedCardIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCardIds([])}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Limpar seleção</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="mb-4 grid grid-cols-2 gap-2 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex sm:flex-wrap sm:gap-2.5">
              <button
                type="button"
                disabled={visibleListCards.length === 0}
                onClick={handleExportAnki}
                className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-1"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>
                  {safeListDeckFilter === "all"
                    ? "Exportar para o Anki (.txt)"
                    : `Exportar "${deckNameById.get(safeListDeckFilter) || "arquivo"}" (.txt)`}
                </span>
              </button>

              {safeListDeckFilter === "all" && decks.length > 1 && (
                <button
                  type="button"
                  disabled={cards.length === 0}
                  onClick={handleExportSeparatedFiles}
                  className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50 sm:col-span-1 sm:text-sm"
                >
                  <Split className="h-4 w-4 shrink-0" />
                  <span>Exportar separados (.txt)</span>
                </button>
              )}

              <button
                type="button"
                disabled={cards.length < 2}
                onClick={handleSortAZ}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:text-sm"
              >
                <ArrowUpDown className="h-4 w-4 shrink-0" />
                <span>Ordenar A–Z</span>
              </button>

              <button
                type="button"
                disabled={cards.length === 0}
                onClick={handleExportJson}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:text-sm"
              >
                <FileJson className="h-4 w-4 shrink-0" />
                <span>Backup JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:text-sm"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>Restaurar JSON</span>
              </button>

              <button
                type="button"
                disabled={cards.length === 0}
                onClick={handleResetLevels}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:text-sm"
              >
                <RefreshCw className="h-4 w-4 shrink-0" />
                <span>Resetar níveis</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>

            {listAlert && (
              <div
                role="status"
                aria-live="polite"
                className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                  listAlert.type === "error"
                    ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                    : listAlert.type === "success"
                      ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/50 dark:bg-green-950/50 dark:text-green-300"
                      : "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/50 dark:text-blue-300"
                }`}
              >
                {listAlert.message}
              </div>
            )}

            {visibleListCards.length === 0 ? (
              <div className="py-10 text-center text-slate-600 dark:text-slate-400">
                <p className="mb-4">
                  {cards.length === 0
                    ? "Nenhum cartão criado ainda."
                    : "Nenhum cartão neste arquivo ainda. Use o Modo de separação ou crie um cartão escolhendo este arquivo."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (safeListDeckFilter !== "all") {
                      setCreateDeckId(safeListDeckFilter);
                    }
                    setActiveTab("create");
                    window.setTimeout(() => wordInputRef.current?.focus(), 0);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {cards.length === 0 ? "Criar primeiro cartão" : "Criar cartão neste arquivo"}
                </button>
              </div>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {visibleListCards.map((card, index) => {
                  const textMode = isTextCard(card);
                  const displayTitle = textMode ? (card.frontText || card.word) : card.word;
                  const levelMeta = getLevelBadgeMeta(card.srs?.level ?? "novo");
                  const reviewSummary = formatReviewSummary(card.srs, referenceNowMs);
                  const currentDeckId = getCardDeckId(card, validDeckIdSet);
                  const isChecked = selectedCardIds.includes(card.id);
                  return (
                  <li
                    key={card.id}
                    className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                      separationMode && isChecked
                        ? "border-blue-500 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30"
                        : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                    }`}
                  >
                    {separationMode && (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        aria-label={`Selecionar cartão ${displayTitle} para separar`}
                        onClick={() => handleToggleSelectCard(card.id)}
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {isChecked ? (
                          <CheckSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <Square className="h-5 w-5 text-slate-400" />
                        )}
                      </button>
                    )}

                    {textMode ? (
                      <div className="flex h-16 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                        <FileText className="h-5 w-5" />
                        <span className="text-[11px] font-semibold">Texto</span>
                      </div>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={card.imageUrl || ""}
                        alt={card.word}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-16 w-20 shrink-0 rounded-md bg-slate-200 object-cover dark:bg-slate-800"
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="break-words text-base font-bold">
                        {index + 1}. {displayTitle}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={`font-semibold ${
                            card.srs?.level === "dificil"
                              ? "text-red-600 dark:text-red-400"
                              : card.srs?.level === "bom"
                                ? "text-blue-600 dark:text-blue-400"
                                : card.srs?.level === "otimo"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {levelMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{reviewSummary}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-blue-400">
                          <Folder className="h-3 w-3 shrink-0" />
                          <span>{deckNameById.get(currentDeckId) || "Geral"}</span>
                        </span>
                      </div>
                      {textMode ? (
                        <div className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-400">
                          {card.backText || card.translation}
                        </div>
                      ) : (
                        <>
                          {card.translation && (
                            <div className="mt-1 break-words text-sm text-slate-600 dark:text-slate-400">
                              {card.translation}
                            </div>
                          )}
                          {card.authorName && (
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <Attribution
                                authorName={card.authorName}
                                authorUrl={card.authorUrl}
                                source={card.source || "unsplash"}
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                      <select
                        value={currentDeckId}
                        aria-label={`Escolher arquivo para o cartão ${displayTitle}`}
                        onChange={(e) => handleMoveSingleCardToDeck(card.id, e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:w-auto"
                      >
                        {decks.map((deck) => (
                          <option key={deck.id} value={deck.id}>
                            Arquivo: {deck.name}
                          </option>
                        ))}
                      </select>

                      <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveCardById(card.id, -1)}
                          aria-label={`Mover cartão ${card.word} para cima`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          <span>Subir</span>
                        </button>

                        <button
                          type="button"
                          disabled={index === visibleListCards.length - 1}
                          onClick={() => moveCardById(card.id, 1)}
                          aria-label={`Mover cartão ${card.word} para baixo`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                          <span>Descer</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteCardById(card.id)}
                          aria-label={`Excluir cartão ${card.word}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-600 dark:hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>
      <OfflineIndicator />
    </div>
  );
}
