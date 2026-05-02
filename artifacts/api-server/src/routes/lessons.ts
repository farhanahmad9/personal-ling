import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db, vocabularyTable, lessonsTable, phrasesTable } from "@workspace/db";
import { ListLessonsQueryParams, GenerateLessonBody, GetLessonParams } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { randomUUID } from "node:crypto";

const router = Router();

router.get("/lessons", async (req, res) => {
  const parsed = ListLessonsQueryParams.safeParse({ userId: req.query.userId });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const lessons = await db
    .select()
    .from(lessonsTable)
    .where(eq(lessonsTable.userId, parsed.data.userId))
    .orderBy(desc(lessonsTable.createdAt));

  res.json(
    lessons.map((l) => ({
      id: l.id,
      userId: l.userId,
      title: l.title,
      wordCount: l.wordCount,
      createdAt: l.createdAt.toISOString(),
    }))
  );
});

router.post("/lessons/generate", async (req, res) => {
  const parsed = GenerateLessonBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const { userId } = parsed.data;

  const vocabWords = await db
    .select()
    .from(vocabularyTable)
    .where(eq(vocabularyTable.userId, userId))
    .orderBy(desc(vocabularyTable.score))
    .limit(30);

  if (vocabWords.length === 0) {
    res.status(400).json({ error: "No vocabulary words found. Complete the onboarding chat first." });
    return;
  }

  const grammarPatterns = await db
    .select()
    .from(phrasesTable)
    .where(eq(phrasesTable.userId, userId))
    .orderBy(desc(phrasesTable.frequency))
    .limit(5);

  const wordList = vocabWords
    .slice(0, 20)
    .map((w) => {
      let contextHsk = "";
      try {
        const ctx = w.context ? JSON.parse(w.context) : {};
        if (ctx.hsk) contextHsk = ` [HSK${ctx.hsk}]`;
      } catch { /* ignore */ }
      return `${w.word}${w.chineseTranslation ? ` (${w.chineseTranslation})` : ""}${contextHsk}`;
    })
    .join(", ");

  const patternsSection = grammarPatterns.length > 0
    ? `\nThe learner also uses these sentence patterns repeatedly:\n${grammarPatterns
        .map((p) => {
          let phraseMeta = { zh: "", examples: [] as string[] };
          try { phraseMeta = JSON.parse(p.phrase); } catch { /* ignore */ }
          return `- "${p.pattern}" → Chinese: "${phraseMeta.zh || "?"}" (used ${p.frequency} times)`;
        })
        .join("\n")}`
    : "";

  const generationPrompt = `You are a personalized Chinese language teacher for an English-speaking learner.

Generate a natural, personalized lesson based on these words and phrases from the learner's actual conversations:
${wordList}${patternsSection}

Create a lesson that feels personal and relevant, with:
- 8-12 vocabulary pairs using words/phrases from the list above (prefer phrases where possible)
- 4-6 sentences that this person would ACTUALLY say in real life using their vocabulary
- 4 multiple-choice quiz questions${grammarPatterns.length > 0 ? `
- 2-3 grammar pattern entries showing how their repeated sentence structures translate to Chinese` : ""}

IMPORTANT: All Chinese translations must be NATURAL native Mandarin — use proper collocations, not literal word-for-word translations.

Return ONLY valid JSON in this EXACT format:
{
  "title": "Lesson title based on the theme of the words",
  "words": [
    {"en": "morning routine", "zh": "晨间习惯", "pinyin": "chén jiān xí guàn"}
  ],
  "sentences": [
    "I do my morning routine every day → 我每天都有晨间习惯"
  ],
  "quiz": [
    {
      "type": "mcq",
      "question": "What is 'morning routine' in Chinese?",
      "options": ["晨间习惯", "早餐时间", "上班路上", "睡前仪式"],
      "answer": "晨间习惯"
    }
  ]${grammarPatterns.length > 0 ? `,
  "grammarPatterns": [
    {
      "pattern": "I go to ___",
      "zh": "我去___",
      "pinyin": "wǒ qù___",
      "examples": [
        {"en": "I go to school", "zh": "我去上学", "pinyin": "wǒ qù shàng xué"},
        {"en": "I go to the canteen", "zh": "我去食堂", "pinyin": "wǒ qù shí táng"}
      ]
    }
  ]` : ""}
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 4096,
    messages: [{ role: "user", content: generationPrompt }],
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  let lessonContent: {
    title?: string;
    words?: { en: string; zh: string; pinyin?: string }[];
    sentences?: string[];
    quiz?: { type: string; question: string; options: string[]; answer: string }[];
    grammarPatterns?: {
      pattern: string;
      zh: string;
      pinyin?: string;
      examples?: { en: string; zh: string; pinyin?: string }[];
    }[];
  } = {};

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) lessonContent = JSON.parse(jsonMatch[0]);
  } catch {
    lessonContent = { title: "Personal Lesson", words: [], sentences: [], quiz: [] };
  }

  const lessonId = randomUUID();
  const wordCount = lessonContent.words?.length ?? 0;
  const title = lessonContent.title ?? "My Chinese Lesson";

  const [lesson] = await db
    .insert(lessonsTable)
    .values({
      id: lessonId,
      userId,
      title,
      lessonJson: JSON.stringify(lessonContent),
      wordCount,
    })
    .returning();

  res.status(201).json({
    id: lesson.id,
    userId: lesson.userId,
    title: lesson.title,
    wordCount: lesson.wordCount,
    createdAt: lesson.createdAt.toISOString(),
  });
});

router.get("/lessons/:id", async (req, res) => {
  const parsed = GetLessonParams.safeParse({ id: req.params.id });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const [lesson] = await db.select().from(lessonsTable).where(eq(lessonsTable.id, parsed.data.id));
  if (!lesson) {
    res.status(404).json({ error: "Lesson not found" });
    return;
  }
  let content: {
    words: { en: string; zh: string; pinyin?: string }[];
    sentences: string[];
    quiz: { type: string; question: string; options: string[]; answer: string }[];
    grammarPatterns?: {
      pattern: string;
      zh: string;
      pinyin?: string;
      examples?: { en: string; zh: string; pinyin?: string }[];
    }[];
  } = { words: [], sentences: [], quiz: [] };
  try {
    content = JSON.parse(lesson.lessonJson);
  } catch {
    //
  }
  res.json({
    id: lesson.id,
    userId: lesson.userId,
    title: lesson.title,
    wordCount: lesson.wordCount,
    content,
    createdAt: lesson.createdAt.toISOString(),
  });
});

export default router;
