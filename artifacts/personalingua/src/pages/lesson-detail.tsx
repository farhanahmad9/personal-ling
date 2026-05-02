import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useGetLesson, useSaveQuizResult, getGetLessonQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Volume2, CheckCircle2, XCircle, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

type GrammarPattern = {
  pattern: string;
  zh: string;
  pinyin?: string;
  examples?: { en: string; zh: string; pinyin?: string }[];
};

export default function LessonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"vocab" | "sentences" | "patterns" | "quiz">("vocab");
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizResults, setQuizResults] = useState<Record<number, boolean>>({});

  const { data: lesson, isLoading } = useGetLesson(
    id || "",
    { query: { enabled: !!id, queryKey: getGetLessonQueryKey(id || "") } }
  );

  const saveQuiz = useSaveQuizResult();

  if (isLoading || !lesson) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const grammarPatterns: GrammarPattern[] = (lesson.content as any).grammarPatterns ?? [];
  const hasPatterns = grammarPatterns.length > 0;

  const tabs = [
    { key: "vocab", label: "Vocabulary" },
    { key: "sentences", label: "Sentences" },
    ...(hasPatterns ? [{ key: "patterns", label: "Patterns" }] : []),
    { key: "quiz", label: "Quiz" },
  ] as { key: typeof activeTab; label: string }[];

  const handleQuizSubmit = () => {
    const question = lesson.content.quiz[currentQuizIndex];
    const answer = quizAnswers[currentQuizIndex];
    if (!answer || !userId) return;

    const isCorrect = answer === question.answer;
    setQuizResults(prev => ({ ...prev, [currentQuizIndex]: isCorrect }));

    saveQuiz.mutate({
      data: {
        userId,
        lessonId: lesson.id,
        question: question.question,
        answer,
        correct: isCorrect
      }
    });

    if (currentQuizIndex < lesson.content.quiz.length - 1) {
      setTimeout(() => setCurrentQuizIndex(prev => prev + 1), 1500);
    }
  };

  const playAudio = (text: string) => {
    if ("speechSynthesis" in window) {
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = "zh-CN";
      window.speechSynthesis.speak(utt);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <Button variant="ghost" onClick={() => setLocation("/app/lessons")} className="mb-4 gap-2">
        <ArrowLeft className="w-4 h-4" /> Back to Lessons
      </Button>

      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">{lesson.title}</h1>
        <p className="text-muted-foreground mt-2 text-lg">{lesson.wordCount} words to learn today</p>
      </div>

      <div className="flex border-b border-border mb-6">
        {tabs.map(tab => (
          <button
            key={tab.key}
            className={`px-6 py-3 text-sm font-medium capitalize border-b-2 transition-colors ${
              activeTab === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            {tab.key === "patterns" && (
              <Badge variant="secondary" className="ml-2 text-[10px] px-1.5 py-0">{grammarPatterns.length}</Badge>
            )}
          </button>
        ))}
      </div>

      {activeTab === "vocab" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lesson.content.words.map((word, i) => (
            <Card key={i} className="overflow-hidden hover-elevate animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${i * 50}ms`, animationFillMode: "both" }}>
              <CardContent className="p-6 flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-bold text-foreground">{word.en}</h3>
                  <div className="mt-2">
                    <p className="text-xl text-primary font-medium">{word.zh}</p>
                    <p className="text-sm text-muted-foreground">{word.pinyin}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => playAudio(word.zh)}>
                  <Volume2 className="w-5 h-5 text-muted-foreground hover:text-primary" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeTab === "sentences" && (
        <div className="space-y-4">
          {lesson.content.sentences.map((sentence, i) => {
            const parts = sentence.split("→");
            const english = parts[0]?.trim();
            const chinese = parts[1]?.trim();
            return (
              <Card key={i} className="animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${i * 50}ms`, animationFillMode: "both" }}>
                <CardContent className="p-6">
                  {english && chinese ? (
                    <div className="space-y-2">
                      <p className="text-base text-muted-foreground">{english}</p>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-primary/50 shrink-0" />
                        <div className="flex-1 flex items-center justify-between">
                          <p className="text-xl font-medium text-foreground">{chinese}</p>
                          <Button variant="ghost" size="icon" className="shrink-0" onClick={() => playAudio(chinese)}>
                            <Volume2 className="w-4 h-4 text-muted-foreground hover:text-primary" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-lg leading-relaxed">{sentence}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "patterns" && hasPatterns && (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">These are sentence patterns we detected from your conversations — now mapped to Chinese.</p>
          {grammarPatterns.map((gp, i) => (
            <Card key={i} className="overflow-hidden animate-in fade-in slide-in-from-bottom-4 border-primary/20" style={{ animationDelay: `${i * 80}ms`, animationFillMode: "both" }}>
              <div className="bg-primary/5 border-b border-primary/10 px-6 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-primary/60 uppercase tracking-wider mb-1">Pattern</p>
                    <h3 className="text-xl font-bold text-foreground font-mono">{gp.pattern}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-primary/60 uppercase tracking-wider mb-1">Chinese</p>
                    <p className="text-xl font-bold text-primary font-mono">{gp.zh}</p>
                    {gp.pinyin && <p className="text-sm text-muted-foreground">{gp.pinyin}</p>}
                  </div>
                </div>
              </div>
              {gp.examples && gp.examples.length > 0 && (
                <CardContent className="p-6">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Examples</p>
                  <div className="space-y-3">
                    {gp.examples.map((ex, j) => (
                      <div key={j} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">{ex.en}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <ChevronRight className="w-3 h-3 text-primary/40 shrink-0" />
                            <p className="text-base font-medium text-foreground">{ex.zh}</p>
                          </div>
                          {ex.pinyin && <p className="text-xs text-muted-foreground/70 ml-4">{ex.pinyin}</p>}
                        </div>
                        <Button variant="ghost" size="icon" className="shrink-0" onClick={() => playAudio(ex.zh)}>
                          <Volume2 className="w-4 h-4 text-muted-foreground hover:text-primary" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {activeTab === "quiz" && lesson.content.quiz.length > 0 && (
        <Card className="max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle>Question {currentQuizIndex + 1} of {lesson.content.quiz.length}</CardTitle>
            <CardDescription>{lesson.content.quiz[currentQuizIndex].type.replace("_", " ")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-xl font-medium">{lesson.content.quiz[currentQuizIndex].question}</p>

            <RadioGroup
              value={quizAnswers[currentQuizIndex] || ""}
              onValueChange={(val) => setQuizAnswers(prev => ({ ...prev, [currentQuizIndex]: val }))}
              className="space-y-3"
            >
              {lesson.content.quiz[currentQuizIndex].options.map((opt, i) => {
                const isSelected = quizAnswers[currentQuizIndex] === opt;
                const isSubmitted = quizResults[currentQuizIndex] !== undefined;
                const isCorrect = isSubmitted && opt === lesson.content.quiz[currentQuizIndex].answer;
                const isWrong = isSubmitted && isSelected && !isCorrect;

                return (
                  <div key={i} className={`flex items-center space-x-3 border p-4 rounded-md transition-colors ${
                    isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                  } ${isCorrect ? "border-green-500 bg-green-500/10" : ""} ${isWrong ? "border-destructive bg-destructive/10" : ""}`}>
                    <RadioGroupItem value={opt} id={`opt-${i}`} disabled={isSubmitted} />
                    <Label htmlFor={`opt-${i}`} className="flex-1 cursor-pointer text-base">
                      {opt}
                    </Label>
                    {isCorrect && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                    {isWrong && <XCircle className="w-5 h-5 text-destructive" />}
                  </div>
                );
              })}
            </RadioGroup>

            <div className="pt-4 flex justify-end">
              {quizResults[currentQuizIndex] === undefined ? (
                <Button
                  onClick={handleQuizSubmit}
                  disabled={!quizAnswers[currentQuizIndex] || saveQuiz.isPending}
                >
                  {saveQuiz.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Answer"}
                </Button>
              ) : currentQuizIndex < lesson.content.quiz.length - 1 ? (
                <Button onClick={() => setCurrentQuizIndex(prev => prev + 1)}>
                  Next Question
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setActiveTab("vocab")}>
                  Review Vocabulary
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
