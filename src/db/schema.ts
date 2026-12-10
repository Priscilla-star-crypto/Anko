import { relations } from "drizzle-orm";
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default("Estudante"),
  avatarUrl: text("avatar_url").notNull().default(""),
  avatarCropJson: text("avatar_crop_json")
    .notNull()
    .default('{"x":0,"y":0,"zoom":1}'),
  bannerUrl: text("banner_url").notNull().default(""),
  bannerPreset: text("banner_preset").notNull().default("ocean"),
  xp: integer("xp").notNull().default(0),
  lastLoginAt: timestamp("last_login_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const decks = pgTable(
  "decks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    name: text("name").notNull(),
    cardCreatedAt: text("card_created_at").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    uniqueIndex("decks_user_client_idx").on(table.userId, table.clientId),
  ]
);

export const flashcards = pgTable(
  "flashcards",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    deckClientId: text("deck_client_id").notNull().default("deck_default"),
    cardType: text("card_type").notNull().default("image"),
    word: text("word").notNull(),
    translation: text("translation"),
    frontText: text("front_text"),
    backText: text("back_text"),
    voiceLang: text("voice_lang"),
    imageUrl: text("image_url"),
    authorName: text("author_name"),
    authorUrl: text("author_url"),
    source: text("source"),
    srsJson: text("srs_json"),
    cardCreatedAt: text("card_created_at").notNull(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => [
    uniqueIndex("flashcards_user_client_idx").on(table.userId, table.clientId),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  decks: many(decks),
  flashcards: many(flashcards),
}));

export const decksRelations = relations(decks, ({ one }) => ({
  owner: one(users, {
    fields: [decks.userId],
    references: [users.id],
  }),
}));

export const flashcardsRelations = relations(flashcards, ({ one }) => ({
  owner: one(users, {
    fields: [flashcards.userId],
    references: [users.id],
  }),
}));
