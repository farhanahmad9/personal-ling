import { useAuth } from "@/hooks/use-auth";
import { useListVocabulary, getListVocabularyQueryKey, useGetVocabularyStats, getGetVocabularyStatsQueryKey, useUpdateVocabWord } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, CheckCircle2, Circle, BookOpen, TrendingUp, AlignLeft, Type } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";

type VocabItem = {
  id: string;
  word: string;
  chineseTranslation?: string;
  pinyinPronunciation?: string;
  context?: string;
  status: string;
  frequency: number;
  tier: number;
};

function parseContext(ctx: string | undefined): { text?: string; hsk?: number } {
  if (!ctx) return {};
  try {
    const parsed = JSON.parse(ctx);
    if (typeof parsed === "object" && parsed !== null) return parsed;
    return { text: ctx };
  } catch {
    return { text: ctx };
  }
}

function isPhrase(word: string): boolean {
  return word.trim().includes(" ");
}

function hskColor(hsk?: number): string {
  if (!hsk) return "bg-muted text-muted-foreground";
  if (hsk <= 2) return "bg-green-100 text-green-700 border-green-200";
  if (hsk <= 4) return "bg-blue-100 text-blue-700 border-blue-200";
  return "bg-purple-100 text-purple-700 border-purple-200";
}

function VocabCard({ word, onUpdate, isPending }: { word: VocabItem; onUpdate: (id: string, status: "not_learned" | "learning" | "mastered") => void; isPending: boolean }) {
  const { text: contextText, hsk } = parseContext(word.context);
  const phrase = isPhrase(word.word);

  return (
    <Card className="overflow-hidden hover:border-primary/50 transition-colors">
      <CardContent className="p-5">
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1 min-w-0 mr-3">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className={`font-bold text-foreground ${phrase ? "text-lg" : "text-xl"}`}>{word.word}</h3>
              {phrase && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-primary/30 text-primary/70">phrase</Badge>
              )}
            </div>
            {word.chineseTranslation && (
              <p className="text-lg text-primary mt-0.5 font-medium">{word.chineseTranslation}</p>
            )}
            {word.pinyinPronunciation && (
              <p className="text-sm text-muted-foreground">{word.pinyinPronunciation}</p>
            )}
            {contextText && (
              <div className="mt-2 space-y-0.5">
                <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider font-medium">
                  {phrase ? "Your pattern detected" : "From your conversation"}
                </p>
                <p className="text-xs text-muted-foreground/80 italic leading-snug">"{contextText}"</p>
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <Badge
              variant={word.status === "mastered" ? "default" : word.status === "learning" ? "secondary" : "outline"}
              className="capitalize text-xs"
            >
              {word.status.replace("_", " ")}
            </Badge>
            {hsk && (
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${hskColor(hsk)}`}>
                HSK {hsk}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2 pt-3 border-t border-border">
          <Button
            size="sm"
            variant={word.status === "learning" ? "default" : "outline"}
            className="flex-1 text-xs"
            onClick={() => onUpdate(word.id, "learning")}
            disabled={word.status === "learning" || isPending}
          >
            Learn
          </Button>
          <Button
            size="sm"
            variant={word.status === "mastered" ? "default" : "outline"}
            className="flex-1 text-xs"
            onClick={() => onUpdate(word.id, "mastered")}
            disabled={word.status === "mastered" || isPending}
          >
            Master
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VocabPage() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState("all");
  const [typeTab, setTypeTab] = useState<"all" | "words" | "phrases">("all");

  const { data: stats, isLoading: isStatsLoading } = useGetVocabularyStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) } }
  );

  const { data: words, isLoading: isWordsLoading } = useListVocabulary(
    { userId: userId || "", status: statusTab !== "all" ? statusTab : undefined },
    { query: { enabled: !!userId, queryKey: getListVocabularyQueryKey({ userId: userId || "", status: statusTab !== "all" ? statusTab : undefined }) } }
  );

  const updateWord = useUpdateVocabWord();

  const handleStatusUpdate = (id: string, newStatus: "not_learned" | "learning" | "mastered") => {
    updateWord.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListVocabularyQueryKey({ userId: userId || "", status: statusTab !== "all" ? statusTab : undefined }) });
        queryClient.invalidateQueries({ queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) });
      }
    });
  };

  const filteredWords = useMemo(() => {
    if (!words) return [];
    if (typeTab === "words") return words.filter(w => !isPhrase(w.word));
    if (typeTab === "phrases") return words.filter(w => isPhrase(w.word));
    return words;
  }, [words, typeTab]);

  const wordCount = useMemo(() => words?.filter(w => !isPhrase(w.word)).length ?? 0, [words]);
  const phraseCount = useMemo(() => words?.filter(w => isPhrase(w.word)).length ?? 0, [words]);

  if (isStatsLoading || isWordsLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">My Vocabulary</h1>
        <p className="text-muted-foreground mt-2 text-lg">Your personal lexicon — words and phrases extracted from your own conversations.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/20 rounded-full text-primary">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total</p>
                <h3 className="text-2xl font-bold text-foreground">{stats?.total || 0}</h3>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-secondary rounded-full text-secondary-foreground">
                <Circle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">To Learn</p>
                <h3 className="text-2xl font-bold text-foreground">{stats?.notLearnedCount || 0}</h3>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-accent rounded-full text-accent-foreground">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Learning</p>
                <h3 className="text-2xl font-bold text-foreground">{stats?.learningCount || 0}</h3>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-primary/10 border-primary/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary rounded-full text-primary-foreground">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Mastered</p>
                <h3 className="text-2xl font-bold text-foreground">{stats?.masteredCount || 0}</h3>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Type:</span>
          <div className="flex gap-1 bg-secondary/60 rounded-lg p-1">
            {(["all", "words", "phrases"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeTab(t)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  typeTab === t
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t === "words" && <Type className="w-3.5 h-3.5" />}
                {t === "phrases" && <AlignLeft className="w-3.5 h-3.5" />}
                {t === "all" ? "All" : t === "words" ? `Words (${wordCount})` : `Phrases (${phraseCount})`}
              </button>
            ))}
          </div>
        </div>

        <Tabs value={statusTab} onValueChange={setStatusTab} className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="not_learned">To Learn</TabsTrigger>
            <TabsTrigger value="learning">Learning</TabsTrigger>
            <TabsTrigger value="mastered">Mastered</TabsTrigger>
          </TabsList>

          <TabsContent value={statusTab}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredWords.map((word, i) => (
                <div
                  key={word.id}
                  className="animate-in fade-in slide-in-from-bottom-4"
                  style={{ animationDelay: `${i * 40}ms`, animationFillMode: "both" }}
                >
                  <VocabCard word={word} onUpdate={handleStatusUpdate} isPending={updateWord.isPending} />
                </div>
              ))}

              {filteredWords.length === 0 && (
                <div className="col-span-full py-12 text-center text-muted-foreground bg-card/50 rounded-lg border border-dashed border-border">
                  {typeTab === "phrases"
                    ? "No phrases found yet. Chat more to discover natural phrases."
                    : "No words found in this category."}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
