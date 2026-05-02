import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, vocabularyTable } from "@workspace/db";
import {
  ListVocabularyQueryParams,
  GetVocabularyStatsQueryParams,
  UpdateVocabWordParams,
  UpdateVocabWordBody,
  ExtractVocabularyBody,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db as dbPool } from "@workspace/db";
import { conversations, messages } from "@workspace/db";
import { eq as drizzleEq, asc } from "drizzle-orm";

const router = Router();

router.get("/vocabulary", async (req, res) => {
  const parsed = ListVocabularyQueryParams.safeParse({
    userId: req.query.userId,
    tier: req.query.tier ? Number(req.query.tier) : undefined,
    status: req.query.status,
  });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const { userId, tier, status } = parsed.data;
  let conditions = [eq(vocabularyTable.userId, userId)];
  if (tier !== undefined) conditions.push(eq(vocabularyTable.tier, tier));
  if (status) conditions.push(eq(vocabularyTable.status, status));

  const words = await db
    .select()
    .from(vocabularyTable)
    .where(and(...conditions))
    .orderBy(desc(vocabularyTable.score));

  res.json(
    words.map((w) => ({
      id: w.id,
      userId: w.userId,
      word: w.word,
      frequency: w.frequency,
      context: w.context ?? undefined,
      tier: w.tier,
      status: w.status,
      score: w.score,
      chineseTranslation: w.chineseTranslation ?? undefined,
      pinyinPronunciation: w.pinyinPronunciation ?? undefined,
      createdAt: w.createdAt.toISOString(),
    }))
  );
});

router.get("/vocabulary/stats", async (req, res) => {
  const parsed = GetVocabularyStatsQueryParams.safeParse({ userId: req.query.userId });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const { userId } = parsed.data;
  const words = await db.select().from(vocabularyTable).where(eq(vocabularyTable.userId, userId));

  const total = words.length;
  const tier1Count = words.filter((w) => w.tier === 1).length;
  const tier2Count = words.filter((w) => w.tier === 2).length;
  const tier3Count = words.filter((w) => w.tier === 3).length;
  const masteredCount = words.filter((w) => w.status === "mastered").length;
  const learningCount = words.filter((w) => w.status === "learning").length;
  const notLearnedCount = words.filter((w) => w.status === "not_learned").length;
  const masteryPercent = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

  res.json({ total, tier1Count, tier2Count, tier3Count, masteredCount, learningCount, notLearnedCount, masteryPercent });
});

router.patch("/vocabulary/:id", async (req, res) => {
  const paramsParsed = UpdateVocabWordParams.safeParse({ id: req.params.id });
  const bodyParsed = UpdateVocabWordBody.safeParse(req.body);
  if (!paramsParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const { id } = paramsParsed.data;
  const { status } = bodyParsed.data;
  const [updated] = await db
    .update(vocabularyTable)
    .set({ ...(status ? { status } : {}) })
    .where(eq(vocabularyTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Word not found" });
    return;
  }
  res.json({
    id: updated.id,
    userId: updated.userId,
    word: updated.word,
    frequency: updated.frequency,
    tier: updated.tier,
    status: updated.status,
    score: updated.score,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.post("/vocabulary/extract", async (req, res) => {
  const parsed = ExtractVocabularyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const { userId, conversationId } = parsed.data;

  const convoMessages = await dbPool
    .select()
    .from(messages)
    .where(drizzleEq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const userText = convoMessages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");

  if (!userText.trim()) {
    res.json({ extracted: 0, total: 0 });
    return;
  }

  const extractionPrompt = `You are a vocabulary extraction engine. Extract the most meaningful English words from this user's natural speech. Focus on content words (nouns, verbs, adjectives, adverbs) that reflect their personal life, routine, emotions, and interests. Exclude stopwords (the, is, and, a, etc) and filler words (um, like, you know).

For each word, provide:
- word: the base form of the word
- frequency: estimated frequency in the text (1-10)
- context: a short phrase showing how they used it
- tier: 1 for top-100-frequency words they use often, 2 for medium, 3 for rare/specialized

Also provide Chinese translation (zh) and pinyin pronunciation.

Return a JSON array of up to 50 words:
[{"word": "coffee", "frequency": 3, "context": "I drink coffee every morning", "tier": 2, "zh": "咖啡", "pinyin": "kā fēi"}]

User's speech:
${userText}

Return ONLY the JSON array, no other text.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 4096,
      messages: [{ role: "user", content: extractionPrompt }],
    });

    const content = response.choices[0]?.message?.content ?? "[]";
    let extractedWords: Array<{
      word: string;
      frequency: number;
      context: string;
      tier: number;
      zh: string;
      pinyin: string;
    }> = [];

    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        extractedWords = JSON.parse(jsonMatch[0]);
      }
    } catch {
      extractedWords = [];
    }

    let newCount = 0;
    for (const w of extractedWords) {
      if (!w.word || typeof w.word !== "string") continue;
      const wordLower = w.word.toLowerCase().trim();
      if (!wordLower) continue;

      const existing = await db
        .select()
        .from(vocabularyTable)
        .where(and(eq(vocabularyTable.userId, userId), eq(vocabularyTable.word, wordLower)));

      if (existing.length > 0) {
        await db
          .update(vocabularyTable)
          .set({
            frequency: (existing[0].frequency ?? 1) + (w.frequency ?? 1),
            score: (existing[0].score ?? 0) + (w.frequency ?? 1) * 2,
          })
          .where(eq(vocabularyTable.id, existing[0].id));
      } else {
        const { randomUUID } = await import("node:crypto");
        await db.insert(vocabularyTable).values({
          id: randomUUID(),
          userId,
          word: wordLower,
          frequency: w.frequency ?? 1,
          context: w.context ?? null,
          tier: w.tier ?? 3,
          status: "not_learned",
          score: (w.frequency ?? 1) * 2,
          chineseTranslation: w.zh ?? null,
          pinyinPronunciation: w.pinyin ?? null,
        });
        newCount++;
      }
    }

    const total = await db.select().from(vocabularyTable).where(eq(vocabularyTable.userId, userId));
    res.json({ extracted: newCount, total: total.length });
  } catch (err) {
    req.log.error({ err }, "Vocabulary extraction failed");
    res.status(500).json({ error: "Extraction failed" });
  }
});

export default router;
