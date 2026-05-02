import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, vocabularyTable, phrasesTable } from "@workspace/db";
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

  const extractionPrompt = `You are a bilingual vocabulary and phrase extraction engine for a Chinese language learning app.

Analyze the user's English speech and extract:
1. SINGLE CONTENT WORDS: nouns, verbs, adjectives, adverbs that reflect their personal life, routine, and interests.
2. NATURAL MULTI-WORD PHRASES (2-6 words): collocations, habitual expressions, and phrases the user uses (e.g., "morning routine", "go to the canteen", "on the way to school", "take a shower").

PRIORITY: Prefer meaningful natural phrases over isolated single words. Extract up to 40 items total. Exclude stopwords and filler words.

For EACH item provide:
- word: the single word in base form, OR the natural multi-word phrase as commonly spoken
- frequency: estimated usage count in this text (1-10)
- context: a short example sentence showing usage
- tier: 1 for high-frequency everyday words/phrases, 2 for common but specific, 3 for rare/specialized
- zh: NATURAL native Mandarin Chinese translation — NOT literal. Use proper collocations:
  * "take a shower" → "洗澡" (NOT "做淋浴")
  * "go to school" → "上学" (NOT "去学校")
  * "take the subway" → "坐地铁"
  * "morning routine" → "晨间习惯"
  * "canteen" → "食堂"
  * "latte" → "拿铁"
  Always choose the most natural, commonly-used Chinese equivalent.
- pinyin: correct Hanyu Pinyin with tone marks for the zh translation
- hsk: estimated HSK level 1-6 (1=absolute beginner, 2=elementary, 3=intermediate, 4=upper-intermediate, 5=advanced, 6=mastery)

Also detect up to 5 GRAMMAR PATTERNS the user repeatedly uses (sentence structures), e.g.:
- "I go to ___" (used with school, work, canteen)
- "After ___ I ___"
- "I usually ___"
- "Every morning I ___"

Return a JSON object in EXACTLY this format:
{
  "vocabulary": [
    {"word": "morning routine", "frequency": 3, "context": "I do my morning routine every day", "tier": 2, "zh": "晨间习惯", "pinyin": "chén jiān xí guàn", "hsk": 3},
    {"word": "coffee", "frequency": 5, "context": "I drink coffee every morning", "tier": 1, "zh": "咖啡", "pinyin": "kā fēi", "hsk": 2}
  ],
  "patterns": [
    {"pattern": "I go to ___", "zh": "我去___", "examples": ["I go to school", "I go to work"], "frequency": 3}
  ]
}

User's speech:
${userText}

Return ONLY the JSON object, no other text.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 4096,
      messages: [{ role: "user", content: extractionPrompt }],
    });

    const content = response.choices[0]?.message?.content ?? "{}";
    let result: {
      vocabulary?: Array<{
        word: string;
        frequency: number;
        context: string;
        tier: number;
        zh: string;
        pinyin: string;
        hsk?: number;
      }>;
      patterns?: Array<{
        pattern: string;
        zh: string;
        examples: string[];
        frequency: number;
      }>;
    } = {};

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      }
    } catch {
      result = {};
    }

    const extractedWords = result.vocabulary ?? [];
    const extractedPatterns = result.patterns ?? [];
    const { randomUUID } = await import("node:crypto");

    let newCount = 0;
    for (const w of extractedWords) {
      if (!w.word || typeof w.word !== "string") continue;
      const wordKey = w.word.toLowerCase().trim();
      if (!wordKey) continue;

      const contextJson = JSON.stringify({
        text: w.context ?? "",
        hsk: w.hsk ?? null,
      });

      const existing = await db
        .select()
        .from(vocabularyTable)
        .where(and(eq(vocabularyTable.userId, userId), eq(vocabularyTable.word, wordKey)));

      if (existing.length > 0) {
        await db
          .update(vocabularyTable)
          .set({
            frequency: (existing[0].frequency ?? 1) + (w.frequency ?? 1),
            score: (existing[0].score ?? 0) + (w.frequency ?? 1) * 2,
            context: contextJson,
          })
          .where(eq(vocabularyTable.id, existing[0].id));
      } else {
        await db.insert(vocabularyTable).values({
          id: randomUUID(),
          userId,
          word: wordKey,
          frequency: w.frequency ?? 1,
          context: contextJson,
          tier: w.tier ?? 3,
          status: "not_learned",
          score: (w.frequency ?? 1) * 2,
          chineseTranslation: w.zh ?? null,
          pinyinPronunciation: w.pinyin ?? null,
        });
        newCount++;
      }
    }

    for (const p of extractedPatterns) {
      if (!p.pattern || typeof p.pattern !== "string") continue;
      const patternKey = p.pattern.trim();
      if (!patternKey) continue;

      const existing = await db
        .select()
        .from(phrasesTable)
        .where(and(eq(phrasesTable.userId, userId), eq(phrasesTable.pattern, patternKey)));

      if (existing.length > 0) {
        await db
          .update(phrasesTable)
          .set({ frequency: (existing[0].frequency ?? 1) + (p.frequency ?? 1) })
          .where(eq(phrasesTable.id, existing[0].id));
      } else {
        await db.insert(phrasesTable).values({
          id: randomUUID(),
          userId,
          phrase: JSON.stringify({ zh: p.zh, examples: p.examples }),
          pattern: patternKey,
          frequency: p.frequency ?? 1,
        });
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
