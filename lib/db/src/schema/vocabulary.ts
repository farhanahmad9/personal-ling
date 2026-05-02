import { pgTable, text, integer, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vocabularyTable = pgTable("vocabulary", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  word: text("word").notNull(),
  frequency: integer("frequency").notNull().default(1),
  context: text("context"),
  tier: integer("tier").notNull().default(3),
  status: text("status").notNull().default("not_learned"),
  score: real("score").notNull().default(0),
  chineseTranslation: text("chinese_translation"),
  pinyinPronunciation: text("pinyin_pronunciation"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertVocabularySchema = createInsertSchema(vocabularyTable).omit({ createdAt: true });
export type InsertVocabulary = z.infer<typeof insertVocabularySchema>;
export type VocabularyWord = typeof vocabularyTable.$inferSelect;
