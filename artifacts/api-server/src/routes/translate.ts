import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

router.post("/quick-translate", async (req, res) => {
  const { sentence } = req.body as { sentence?: string };
  if (!sentence || typeof sentence !== "string" || sentence.trim().length === 0) {
    res.status(400).json({ error: "sentence required" });
    return;
  }

  const prompt = `Translate this English sentence to natural Mandarin Chinese. Then extract 2-5 key word mappings.

Sentence: "${sentence.trim()}"

Rules:
- Use NATURAL Chinese — e.g. "go to school" → "上学", "go to canteen" → "去食堂"
- Do NOT translate literally word-for-word
- For mappings, pick the most learnable key nouns/verbs

Return ONLY valid JSON, no other text:
{
  "chinese": "complete natural Chinese translation",
  "pinyin": "full pinyin with tones",
  "mappings": [
    {"en": "school", "zh": "学校", "pinyin": "xuéxiào"},
    {"en": "morning", "zh": "早上", "pinyin": "zǎoshang"}
  ]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 512,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "{}";
    let result: { chinese?: string; pinyin?: string; mappings?: Array<{ en: string; zh: string; pinyin?: string }> } = {};
    try {
      const match = content.match(/\{[\s\S]*\}/);
      if (match) result = JSON.parse(match[0]);
    } catch {
      result = {};
    }

    if (!result.chinese) {
      res.status(500).json({ error: "Translation failed" });
      return;
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Translation failed" });
  }
});

export default router;
