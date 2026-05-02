import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const phrasesTable = pgTable("phrases", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  phrase: text("phrase").notNull(),
  pattern: text("pattern"),
  frequency: integer("frequency").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPhraseSchema = createInsertSchema(phrasesTable).omit({ createdAt: true });
export type InsertPhrase = z.infer<typeof insertPhraseSchema>;
export type Phrase = typeof phrasesTable.$inferSelect;
