import { Router } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, vocabularyTable } from "@workspace/db";
import { randomUUID } from "node:crypto";

const router = Router();

async function getUserWithVocabCount(userId: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return null;
  const [{ vocabCount }] = await db
    .select({ vocabCount: count() })
    .from(vocabularyTable)
    .where(eq(vocabularyTable.userId, userId));
  return {
    id: user.id,
    languageTarget: user.languageTarget,
    onboardingComplete: user.onboardingComplete,
    vocabCount: Number(vocabCount ?? 0),
    createdAt: user.createdAt.toISOString(),
  };
}

router.get("/users/me", async (req, res) => {
  const userId = req.query.userId as string | undefined;
  if (!userId) {
    res.status(404).json({ error: "No user session" });
    return;
  }
  const user = await getUserWithVocabCount(userId);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(user);
});

router.post("/users/me", async (req, res) => {
  const { sessionId } = req.body as { sessionId?: string };
  const userId = sessionId ?? randomUUID();

  const existing = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (existing.length > 0) {
    const user = await getUserWithVocabCount(userId);
    res.json(user);
    return;
  }

  const [user] = await db.insert(usersTable).values({ id: userId }).returning();
  res.json({
    id: user.id,
    languageTarget: user.languageTarget,
    onboardingComplete: user.onboardingComplete,
    vocabCount: 0,
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
