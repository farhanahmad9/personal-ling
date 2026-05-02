import { useAuth } from "@/hooks/use-auth";
import { useGetQuizStats, getGetQuizStatsQueryKey, useGetVocabularyStats, getGetVocabularyStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, Target, Flame, CheckCircle2, TrendingUp } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export default function ProgressPage() {
  const { userId } = useAuth();
  
  const { data: quizStats, isLoading: isQuizLoading } = useGetQuizStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetQuizStatsQueryKey({ userId: userId || "" }) } }
  );

  const { data: vocabStats, isLoading: isVocabLoading } = useGetVocabularyStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) } }
  );

  if (isQuizLoading || isVocabLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">My Progress</h1>
        <p className="text-muted-foreground mt-2 text-lg">Track your learning journey and mastery.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="col-span-1 md:col-span-2 bg-card border-border shadow-sm">
          <CardHeader>
            <CardTitle>Vocabulary Mastery</CardTitle>
            <CardDescription>Your overall progress in learning extracted words.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium text-muted-foreground">Mastery Progress</span>
                <span className="font-bold text-primary">{vocabStats?.masteryPercent || 0}%</span>
              </div>
              <Progress value={vocabStats?.masteryPercent || 0} className="h-3" />
            </div>
            
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">Tier 1 (Core)</p>
                <p className="text-2xl font-bold text-foreground">{vocabStats?.tier1Count || 0}</p>
              </div>
              <div className="text-center border-l border-r border-border">
                <p className="text-sm text-muted-foreground mb-1">Tier 2 (Common)</p>
                <p className="text-2xl font-bold text-foreground">{vocabStats?.tier2Count || 0}</p>
              </div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">Tier 3 (Specific)</p>
                <p className="text-2xl font-bold text-foreground">{vocabStats?.tier3Count || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-border shadow-sm">
          <CardContent className="p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary">
              <Target className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-foreground">{quizStats?.accuracyPercent || 0}%</h3>
              <p className="text-sm font-medium text-muted-foreground mt-1">Quiz Accuracy</p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-border shadow-sm">
          <CardContent className="p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center text-orange-500">
              <Flame className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-foreground">{quizStats?.recentStreak || 0}</h3>
              <p className="text-sm font-medium text-muted-foreground mt-1">Current Streak</p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-border shadow-sm">
          <CardContent className="p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center text-green-500">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-foreground">{quizStats?.correctCount || 0}</h3>
              <p className="text-sm font-medium text-muted-foreground mt-1">Correct Answers</p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-border shadow-sm">
          <CardContent className="p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center text-blue-500">
              <TrendingUp className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-foreground">{quizStats?.totalAttempts || 0}</h3>
              <p className="text-sm font-medium text-muted-foreground mt-1">Total Attempts</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
