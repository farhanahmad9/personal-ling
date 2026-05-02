import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db, vocabularyTable, lessonsTable } from "@workspace/db";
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

  const wordList = vocabWords
    .slice(0, 20)
    .map((w) => `${w.word}${w.chineseTranslation ? ` (${w.chineseTranslation})` : ""}`)
    .join(", ");

  const generationPrompt = `You are a personalized Chinese language teacher. Generate a lesson based on these English words that the learner uses in their daily life: ${wordList}

Create a natural, personalized lesson with:
- 8-12 vocabulary pairs using ONLY words from the list above
- 4-6 sentences using these words in real-life context (the kind of sentences this person would actually say)
- 4 multiple-choice quiz questions

Return ONLY valid JSON in this exact format:
{
  "title": "Lesson title based on the theme of the words",
  "words": [
    {"en": "coffee", "zh": "咖啡", "pinyin": "kā fēi"}
  ],
  "sentences": [
    "I drink coffee every morning → 我每天早上喝咖啡"
  ],
  "quiz": [
    {
      "type": "mcq",
      "question": "What is 'coffee' in Chinese?",
      "options": ["咖啡", "茶", "水", "果汁"],
      "answer": "咖啡"
    }
  ]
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
  let content = { words: [], sentences: [], quiz: [] };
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
