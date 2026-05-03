import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useGetLesson, useSaveQuizResult, getGetLessonQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Volume2, CheckCircle2, XCircle, ChevronRight, Trophy, Share2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useStreak } from "@/hooks/use-streak";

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
  const { recordLessonCompleted } = useStreak();

  const [activeTab, setActiveTab] = useState<"vocab" | "sentences" | "patterns" | "quiz">("vocab");
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizResults, setQuizResults] = useState<Record<number, boolean>>({});
  const [quizFinished, setQuizFinished] = useState(false);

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

  const totalQuestions = lesson.content.quiz.length;
  const correctCount = Object.values(quizResults).filter(Boolean).length;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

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

    const isLastQuestion = currentQuizIndex >= totalQuestions - 1;
    if (!isLastQuestion) {
      setTimeout(() => setCurrentQuizIndex(prev => prev + 1), 1500);
    } else {
      setTimeout(() => {
        setQuizFinished(true);
        recordLessonCompleted();
      }, 1200);
    }
  };

  const playAudio = (text: string) => {
    if ("speechSynthesis" in window) {
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = "zh-CN";
      window.speechSynthesis.speak(utt);
    }
  };

  const shareResult = () => {
    const text = `I just scored ${scorePercent}% on a personalized Chinese lesson built from my vocabulary!\n\nPersonaLingua — learning Chinese built from your life`;
    navigator.clipboard.writeText(text).catch(() => {});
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
            {tab.key === "quiz" && quizFinished && (
              <Badge variant="secondary" className="ml-2 text-[10px] px-1.5 py-0 bg-green-100 text-green-700">{scorePercent}%</Badge>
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

      {activeTab === "quiz" && totalQuestions > 0 && (
        <>
          {quizFinished ? (
            /* ── Post-quiz progress feedback ── */
            <Card className="max-w-2xl mx-auto overflow-hidden animate-in fade-in zoom-in-95 duration-400">
              <div className={`px-8 py-10 text-center space-y-4 ${scorePercent >= 80 ? "bg-green-50 dark:bg-green-950/20" : scorePercent >= 50 ? "bg-primary/5" : "bg-muted/40"}`}>
                <div className="w-20 h-20 mx-auto rounded-full flex items-center justify-center text-3xl
                  ${scorePercent >= 80 ? 'bg-green-100 text-green-600' : 'bg-primary/10 text-primary'}">
                  <Trophy className={`w-10 h-10 ${scorePercent >= 80 ? "text-green-500" : "text-primary"}`} />
                </div>
                <div>
                  <p className="text-5xl font-bold text-foreground">{scorePercent}%</p>
                  <p className="text-muted-foreground mt-1 text-lg">
                    {correctCount} of {totalQuestions} correct
                  </p>
                </div>
                <p className="text-base text-foreground font-medium">
                  {scorePercent === 100
                    ? "Perfect score! These words are now yours."
                    : scorePercent >= 80
                    ? "Excellent — your vocabulary is clearly growing."
                    : scorePercent >= 50
                    ? "Good progress. Review the vocab tab to reinforce."
                    : "Keep going — repetition is how language sticks."}
                </p>

                {/* Streak bump notice */}
                <div className="inline-flex items-center gap-2 bg-background/80 border border-border rounded-full px-4 py-2 text-sm font-medium text-foreground">
                  <span>🔥</span> Lesson counted toward today's goal
                </div>
              </div>

              <CardContent className="p-6 space-y-3">
                <div className="flex flex-wrap gap-3 justify-center">
                  <Button variant="outline" onClick={() => setActiveTab("vocab")} className="gap-2">
                    <ChevronRight className="w-4 h-4" />
                    Review vocabulary
                  </Button>
                  <Button variant="outline" onClick={shareResult} className="gap-2">
                    <Share2 className="w-4 h-4" />
                    Share result
                  </Button>
                  <Button onClick={() => setLocation("/app/lessons")} className="gap-2">
                    Next lesson
                  </Button>
                </div>
                <p className="text-xs text-center text-muted-foreground">
                  Come back tomorrow to lock in these words
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="max-w-2xl mx-auto">
              <CardHeader>
                <CardTitle>Question {currentQuizIndex + 1} of {totalQuestions}</CardTitle>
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

                <div className="pt-4 flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">
                    {Object.keys(quizResults).length} answered
                  </span>
                  {quizResults[currentQuizIndex] === undefined ? (
                    <Button
                      onClick={handleQuizSubmit}
                      disabled={!quizAnswers[currentQuizIndex] || saveQuiz.isPending}
                    >
                      {saveQuiz.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Answer"}
                    </Button>
                  ) : currentQuizIndex < totalQuestions - 1 ? (
                    <Button onClick={() => setCurrentQuizIndex(prev => prev + 1)}>
                      Next Question
                    </Button>
                  ) : (
                    <Button onClick={() => { setQuizFinished(true); recordLessonCompleted(); }}>
                      See Results
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
