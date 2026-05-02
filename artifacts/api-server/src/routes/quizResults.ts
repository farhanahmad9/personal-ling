import { Router } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, quizResultsTable } from "@workspace/db";
import { SaveQuizResultBody, GetQuizStatsQueryParams } from "@workspace/api-zod";
import { randomUUID } from "node:crypto";

const router = Router();

router.post("/quiz-results", async (req, res) => {
  const parsed = SaveQuizResultBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const { userId, lessonId, question, answer, correct } = parsed.data;
  const [result] = await db
    .insert(quizResultsTable)
    .values({
      id: randomUUID(),
      userId,
      lessonId: lessonId ?? null,
      question,
      answer,
      correct,
    })
    .returning();

  res.status(201).json({
    id: result.id,
    userId: result.userId,
    lessonId: result.lessonId ?? undefined,
    question: result.question,
    answer: result.answer,
    correct: result.correct,
    createdAt: result.createdAt.toISOString(),
  });
});

router.get("/quiz-results/stats", async (req, res) => {
  const parsed = GetQuizStatsQueryParams.safeParse({ userId: req.query.userId });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const { userId } = parsed.data;
  const results = await db
    .select()
    .from(quizResultsTable)
    .where(eq(quizResultsTable.userId, userId))
    .orderBy(desc(quizResultsTable.createdAt));

  const totalAttempts = results.length;
  const correctCount = results.filter((r) => r.correct).length;
  const accuracyPercent = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;

  let recentStreak = 0;
  for (const r of results) {
    if (r.correct) recentStreak++;
    else break;
  }

  res.json({ totalAttempts, correctCount, accuracyPercent, recentStreak });
});

export default router;
