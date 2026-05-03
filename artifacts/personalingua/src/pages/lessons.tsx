import { useAuth } from "@/hooks/use-auth";
import { useListLessons, getListLessonsQueryKey, useGenerateLesson, useGetVocabularyStats, getGetVocabularyStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, ArrowRight, Calendar, BookOpen } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { format } from "date-fns";

export default function LessonsPage() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  const { data: stats } = useGetVocabularyStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) } }
  );

  const { data: lessons, isLoading } = useListLessons(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getListLessonsQueryKey({ userId: userId || "" }) } }
  );

  const generateLesson = useGenerateLesson();

  const handleGenerateLesson = () => {
    if (!userId) return;
    generateLesson.mutate({ data: { userId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListLessonsQueryKey({ userId }) });
      }
    });
  };

  const vocabCount = stats?.total || 0;
  const canGenerateLesson = vocabCount >= 20;

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">My Lessons</h1>
          <p className="text-muted-foreground mt-2 text-lg">Each lesson is built entirely from your own words and phrases.</p>
        </div>
        <Button 
          onClick={handleGenerateLesson} 
          disabled={generateLesson.isPending || !canGenerateLesson}
          className="gap-2 shadow-sm hover-elevate"
        >
          {generateLesson.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Generate New Lesson
        </Button>
      </div>

      {!canGenerateLesson && (
        <Card className="bg-secondary/50 border-secondary border-dashed">
          <CardContent className="p-6 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-foreground">Keep Chatting to Unlock Lessons</h3>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto">
              You need at least 20 words in your vocabulary to generate a personalized lesson. You currently have {vocabCount} words. Head back to the chat to learn more!
            </p>
            <div className="mt-6">
              <Link href="/app">
                <Button variant="outline" className="gap-2">
                  Go to Chat <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {lessons?.map((lesson, i) => (
          <Card key={lesson.id} className="group hover:border-primary/50 transition-all hover:shadow-md animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${i * 100}ms`, animationFillMode: "both" }}>
            <CardHeader>
              <CardTitle className="text-xl">{lesson.title}</CardTitle>
              <CardDescription className="flex items-center gap-2 mt-2">
                <Calendar className="w-4 h-4" />
                {format(new Date(lesson.createdAt), "MMM d, yyyy")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-primary bg-primary/10 w-fit px-3 py-1 rounded-md">
                <BookOpen className="w-4 h-4" />
                {lesson.wordCount} Words
              </div>
              <p className="text-[11px] text-muted-foreground/60 font-medium uppercase tracking-wider">Based on your vocabulary</p>
            </CardContent>
            <CardFooter className="pt-0">
              <Link href={`/app/lessons/${lesson.id}`} className="w-full">
                <Button className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors gap-2" variant="outline">
                  Start Lesson <ArrowRight className="w-4 h-4 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                </Button>
              </Link>
            </CardFooter>
          </Card>
        ))}

        {lessons?.length === 0 && canGenerateLesson && (
          <div className="col-span-full py-12 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-medium text-foreground">Ready for your first lesson</h3>
            <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
              We've collected enough vocabulary from your conversations. Generate your first lesson to start learning!
            </p>
            <Button onClick={handleGenerateLesson} className="mt-6 gap-2 shadow-sm" disabled={generateLesson.isPending}>
              {generateLesson.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Generate First Lesson
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Sparkles(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </svg>
  );
}
