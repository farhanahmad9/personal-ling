import { useAuth } from "@/hooks/use-auth";
import { useListVocabulary, getListVocabularyQueryKey, useGetVocabularyStats, getGetVocabularyStatsQueryKey, useUpdateVocabWord } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, CheckCircle2, Circle, BookOpen, TrendingUp } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

export default function VocabPage() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("all");

  const { data: stats, isLoading: isStatsLoading } = useGetVocabularyStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) } }
  );

  const { data: words, isLoading: isWordsLoading } = useListVocabulary(
    { userId: userId || "", status: activeTab !== "all" ? activeTab : undefined },
    { query: { enabled: !!userId, queryKey: getListVocabularyQueryKey({ userId: userId || "", status: activeTab !== "all" ? activeTab : undefined }) } }
  );

  const updateWord = useUpdateVocabWord();

  const handleStatusUpdate = (id: string, newStatus: "not_learned" | "learning" | "mastered") => {
    updateWord.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListVocabularyQueryKey({ userId: userId || "", status: activeTab !== "all" ? activeTab : undefined }) });
        queryClient.invalidateQueries({ queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) });
      }
    });
  };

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
        <p className="text-muted-foreground mt-2 text-lg">Your personalized lexicon extracted from our conversations.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/20 rounded-full text-primary">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Words</p>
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

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="all">All Words</TabsTrigger>
          <TabsTrigger value="not_learned">To Learn</TabsTrigger>
          <TabsTrigger value="learning">Learning</TabsTrigger>
          <TabsTrigger value="mastered">Mastered</TabsTrigger>
        </TabsList>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {words?.map((word, i) => (
            <Card key={word.id} className="overflow-hidden hover:border-primary/50 transition-colors animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${i * 50}ms`, animationFillMode: "both" }}>
              <CardContent className="p-5">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">{word.word}</h3>
                    {word.chineseTranslation && (
                      <p className="text-lg text-primary mt-1 font-medium">{word.chineseTranslation}</p>
                    )}
                    {word.pinyinPronunciation && (
                      <p className="text-sm text-muted-foreground">{word.pinyinPronunciation}</p>
                    )}
                  </div>
                  <Badge variant={word.status === "mastered" ? "default" : word.status === "learning" ? "secondary" : "outline"} className="capitalize">
                    {word.status.replace("_", " ")}
                  </Badge>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-border">
                  <Button 
                    size="sm" 
                    variant={word.status === "learning" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleStatusUpdate(word.id, "learning")}
                    disabled={word.status === "learning" || updateWord.isPending}
                  >
                    Learn
                  </Button>
                  <Button 
                    size="sm" 
                    variant={word.status === "mastered" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleStatusUpdate(word.id, "mastered")}
                    disabled={word.status === "mastered" || updateWord.isPending}
                  >
                    Master
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          
          {words?.length === 0 && (
            <div className="col-span-full py-12 text-center text-muted-foreground bg-card/50 rounded-lg border border-dashed border-border">
              No words found in this category.
            </div>
          )}
        </div>
      </Tabs>
    </div>
  );
}
