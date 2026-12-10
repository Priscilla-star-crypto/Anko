import { and, eq, notInArray } from "drizzle-orm";
import { db } from "./index.ts";
import { decks, flashcards, users } from "./schema.ts";

export interface SyncProfileInput {
  name: string;
  avatarUrl: string;
  avatarCropJson: string;
  bannerUrl: string;
  bannerPreset: string;
  xp: number;
}

export interface SyncDeckInput {
  clientId: string;
  name: string;
  cardCreatedAt: string;
}

export interface SyncCardInput {
  clientId: string;
  deckClientId: string;
  cardType: "image" | "text";
  word: string;
  translation: string | null;
  frontText: string | null;
  backText: string | null;
  voiceLang: string | null;
  imageUrl: string | null;
  authorName: string | null;
  authorUrl: string | null;
  source: string | null;
  srsJson: string | null;
  cardCreatedAt: string;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  suggestedName?: string
) {
  try {
    const cleanName =
      suggestedName && suggestedName.trim()
        ? suggestedName.trim().slice(0, 40)
        : "Estudante";
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          lastLoginAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Falha ao registrar sessão do usuário no banco de dados.", {
      cause: error,
    });
  }
}

export async function getUserWorkspace(uid: string) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    const user = userRows[0];
    if (!user) {
      return null;
    }

    const [userDecks, userCards] = await Promise.all([
      db
        .select({
          clientId: decks.clientId,
          name: decks.name,
          cardCreatedAt: decks.cardCreatedAt,
        })
        .from(decks)
        .where(eq(decks.userId, user.id)),
      db
        .select({
          clientId: flashcards.clientId,
          deckClientId: flashcards.deckClientId,
          cardType: flashcards.cardType,
          word: flashcards.word,
          translation: flashcards.translation,
          frontText: flashcards.frontText,
          backText: flashcards.backText,
          voiceLang: flashcards.voiceLang,
          imageUrl: flashcards.imageUrl,
          authorName: flashcards.authorName,
          authorUrl: flashcards.authorUrl,
          source: flashcards.source,
          srsJson: flashcards.srsJson,
          cardCreatedAt: flashcards.cardCreatedAt,
        })
        .from(flashcards)
        .where(eq(flashcards.userId, user.id)),
    ]);

    return {
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        avatarCropJson: user.avatarCropJson,
        bannerUrl: user.bannerUrl,
        bannerPreset: user.bannerPreset,
        xp: user.xp,
      },
      decks: userDecks,
      cards: userCards,
    };
  } catch (error) {
    console.error("Database workspace fetch failed:", error);
    throw new Error("Falha ao carregar dados da conta no banco de dados.", {
      cause: error,
    });
  }
}

export async function syncUserWorkspace(
  uid: string,
  email: string,
  profile: SyncProfileInput,
  incomingDecks: SyncDeckInput[],
  incomingCards: SyncCardInput[]
) {
  try {
    return await db.transaction(async (tx) => {
      const upsertedUsers = await tx
        .insert(users)
        .values({
          uid,
          email,
          displayName: profile.name,
          avatarUrl: profile.avatarUrl,
          avatarCropJson: profile.avatarCropJson,
          bannerUrl: profile.bannerUrl,
          bannerPreset: profile.bannerPreset,
          xp: profile.xp,
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email,
            displayName: profile.name,
            avatarUrl: profile.avatarUrl,
            avatarCropJson: profile.avatarCropJson,
            bannerUrl: profile.bannerUrl,
            bannerPreset: profile.bannerPreset,
            xp: profile.xp,
            lastLoginAt: new Date(),
          },
        })
        .returning();

      const user = upsertedUsers[0];

      const deckIds = incomingDecks.map((d) => d.clientId);
      if (deckIds.length > 0) {
        await tx
          .delete(decks)
          .where(
            and(
              eq(decks.userId, user.id),
              notInArray(decks.clientId, deckIds)
            )
          );
        for (const deck of incomingDecks) {
          await tx
            .insert(decks)
            .values({
              userId: user.id,
              clientId: deck.clientId,
              name: deck.name,
              cardCreatedAt: deck.cardCreatedAt,
            })
            .onConflictDoUpdate({
              target: [decks.userId, decks.clientId],
              set: {
                name: deck.name,
                cardCreatedAt: deck.cardCreatedAt,
              },
            });
        }
      } else {
        await tx.delete(decks).where(eq(decks.userId, user.id));
      }

      const cardIds = incomingCards.map((c) => c.clientId);
      if (cardIds.length > 0) {
        await tx
          .delete(flashcards)
          .where(
            and(
              eq(flashcards.userId, user.id),
              notInArray(flashcards.clientId, cardIds)
            )
          );
        for (const card of incomingCards) {
          await tx
            .insert(flashcards)
            .values({
              userId: user.id,
              clientId: card.clientId,
              deckClientId: card.deckClientId,
              cardType: card.cardType,
              word: card.word,
              translation: card.translation,
              frontText: card.frontText,
              backText: card.backText,
              voiceLang: card.voiceLang,
              imageUrl: card.imageUrl,
              authorName: card.authorName,
              authorUrl: card.authorUrl,
              source: card.source,
              srsJson: card.srsJson,
              cardCreatedAt: card.cardCreatedAt,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [flashcards.userId, flashcards.clientId],
              set: {
                deckClientId: card.deckClientId,
                cardType: card.cardType,
                word: card.word,
                translation: card.translation,
                frontText: card.frontText,
                backText: card.backText,
                voiceLang: card.voiceLang,
                imageUrl: card.imageUrl,
                authorName: card.authorName,
                authorUrl: card.authorUrl,
                source: card.source,
                srsJson: card.srsJson,
                cardCreatedAt: card.cardCreatedAt,
                updatedAt: new Date(),
              },
            });
        }
      } else {
        await tx.delete(flashcards).where(eq(flashcards.userId, user.id));
      }

      return {
        syncedDecks: incomingDecks.length,
        syncedCards: incomingCards.length,
      };
    });
  } catch (error) {
    console.error("Database workspace sync failed:", error);
    throw new Error("Falha ao salvar dados no banco de dados.", {
      cause: error,
    });
  }
}
