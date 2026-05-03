import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import {
  useListOpenaiConversations, getListOpenaiConversationsQueryKey,
  useCreateOpenaiConversation,
  useListOpenaiMessages, getListOpenaiMessagesQueryKey,
  useExtractVocabulary,
  useGetVocabularyStats, getGetVocabularyStatsQueryKey,
  useListVocabulary, getListVocabularyQueryKey,
} from "@workspace/api-client-react";
import { useVoiceStream } from "@workspace/integrations-openai-ai-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mic, Send, StopCircle, Bot, User as UserIcon, Loader2, Sparkles, RotateCcw, Share2, ArrowRight, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ShareCard } from "@/components/share-card";
import { useStreak } from "@/hooks/use-streak";

type QuickStartResult = {
  source: string;
  chinese: string;
  pinyin?: string;
  mappings: Array<{ en: string; zh: string; pinyin?: string }>;
};

export default function ChatPage() {
  const { userId, isInitializing } = useAuth();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { recordActivity, saveLastWords, lastWords, dismissLastWords } = useStreak();

  const [conversationId, setConversationId] = useState<number | null>(null);
  const [inputText, setInputText] = useState("");
  const [quickStartText, setQuickStartText] = useState("");
  const [quickStartResult, setQuickStartResult] = useState<QuickStartResult | null>(null);
  const [isQuickStartSubmitting, setIsQuickStartSubmitting] = useState(false);
  const [quickStartError, setQuickStartError] = useState("");
  const [showShareCard, setShowShareCard] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations, isLoading: isConversationsLoading } = useListOpenaiConversations(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getListOpenaiConversationsQueryKey({ userId: userId || "" }) } }
  );

  const { data: vocabStats } = useGetVocabularyStats(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getGetVocabularyStatsQueryKey({ userId: userId || "" }) } }
  );

  const { data: vocabWords } = useListVocabulary(
    { userId: userId || "" },
    { query: { enabled: !!userId, queryKey: getListVocabularyQueryKey({ userId: userId || "" }) } }
  );

  const createConv = useCreateOpenaiConversation();
  const extractVocab = useExtractVocabulary();

  const { data: messages, isLoading: isMessagesLoading } = useListOpenaiMessages(
    conversationId || 0,
    { query: { enabled: !!conversationId, queryKey: getListOpenaiMessagesQueryKey(conversationId || 0) } }
  );

  useVoiceStream({
    workletPath: import.meta.env.BASE_URL + "audio-playback-worklet.js",
    onTranscript: (_, full) => setStreamingMessage(full),
    onComplete: () => {
      setIsRecording(false);
      setStreamingMessage("");
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(conversationId || 0) });
      if (userId && conversationId) {
        extractVocab.mutate({ data: { userId, conversationId } });
      }
    }
  });

  useEffect(() => {
    if (conversations && conversations.length > 0 && !conversationId) {
      setConversationId(conversations[0].id);
    } else if (conversations && conversations.length === 0 && !createConv.isPending && userId) {
      createConv.mutate({ data: { title: "Language Assessment", userId } }, {
        onSuccess: (data) => setConversationId(data.id)
      });
    }
  }, [conversations, userId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, streamingMessage]);

  const handleSendText = async () => {
    if (!inputText.trim() || !conversationId || !userId) return;
    const text = inputText;
    setInputText("");
    setIsSending(true);
    recordActivity();

    try {
      const response = await fetch(`/api/openai/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, userId }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n\n").filter(Boolean)) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6);
            if (dataStr === "[DONE]") continue;
            try {
              const data = JSON.parse(dataStr);
              if (data.content) { assistantText += data.content; setStreamingMessage(assistantText); }
              if (data.done) break;
            } catch { /* ignore */ }
          }
        }
      }

      setStreamingMessage("");
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(conversationId) });
      extractVocab.mutate({ data: { userId, conversationId } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetVocabularyStatsQueryKey({ userId }) });
          queryClient.invalidateQueries({ queryKey: getListVocabularyQueryKey({ userId }) });
          if (vocabWords && vocabWords.length > 0) {
            const sample = vocabWords
              .filter(w => w.chineseTranslation)
              .slice(0, 3)
              .map(w => ({ en: w.word, zh: w.chineseTranslation! }));
            saveLastWords(sample, vocabWords.length);
          }
        }
      });
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsSending(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      setIsRecording(false);
      return;
    }
    if (!conversationId) return;
    setIsRecording(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      const chunks: BlobPart[] = [];
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        stream.getTracks().forEach(t => t.stop());
        setIsRecording(false);
        setStreamingMessage("Processing voice...");
        const buffer = await blob.arrayBuffer();
        const base64Audio = btoa(String.fromCharCode(...new Uint8Array(buffer)));
        const response = await fetch(`/api/openai/conversations/${conversationId}/voice-messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audio: base64Audio, userId }),
        });
        if (!response.body) return;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let transcript = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          for (const line of decoder.decode(value, { stream: true }).split("\n\n").filter(Boolean)) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === "transcript") { transcript += data.data; setStreamingMessage(transcript); }
              } catch { /* ignore */ }
            }
          }
        }
        setStreamingMessage("");
        queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(conversationId!) });
        extractVocab.mutate({ data: { userId: userId!, conversationId: conversationId! } });
      };
      mediaRecorder.start();
      setTimeout(() => { if (mediaRecorder.state === "recording") mediaRecorder.stop(); }, 10000);
    } catch (e) {
      console.error(e);
      setIsRecording(false);
    }
  };

  const handleQuickStart = async () => {
    const wordCount = quickStartText.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount < 5 || wordCount > 25) {
      setQuickStartError("Try a full sentence (e.g., 'I go to school in the morning')");
      return;
    }
    setQuickStartError("");
    setIsQuickStartSubmitting(true);
    try {
      const res = await fetch("/api/quick-translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: quickStartText.trim() }),
      });
      if (!res.ok) throw new Error("Translation failed");
      const data = await res.json();
      setQuickStartResult({
        source: quickStartText.trim(),
        chinese: data.chinese ?? "",
        pinyin: data.pinyin,
        mappings: data.mappings ?? [],
      });
      recordActivity();
    } catch {
      setQuickStartError("Couldn't translate right now. Try again.");
    } finally {
      setIsQuickStartSubmitting(false);
    }
  };

  if (isInitializing || isConversationsLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const vocabCount = vocabStats?.total || 0;
  const canGenerateLesson = vocabCount >= 20;
  const quickStartWordCount = quickStartText.trim().split(/\s+/).filter(Boolean).length;
  const isQuickStartValid = quickStartWordCount >= 5 && quickStartWordCount <= 25;

  const userMessages = messages?.filter(m => m.role === "user") ?? [];
  const recallWord = vocabWords?.find(w => w.chineseTranslation && !w.word.includes(" "));

  return (
    <div className="flex flex-col h-full bg-background relative">
      {showShareCard && quickStartResult && (
        <ShareCard
          sentence={quickStartResult.source}
          chinese={quickStartResult.chinese}
          mappings={quickStartResult.mappings}
          onClose={() => setShowShareCard(false)}
        />
      )}

      {/* Session recall banner */}
      {lastWords && lastWords.words.length > 0 && (
        <div className="bg-primary/5 border-b border-primary/15 px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm font-medium text-foreground">Welcome back!</span>
            <span className="text-sm text-muted-foreground">Last session:</span>
            {lastWords.words.map(w => (
              <span key={w.en} className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full font-medium">
                {w.en} → {w.zh}
              </span>
            ))}
            <span className="text-sm text-muted-foreground">Continue?</span>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-6 w-6" onClick={dismissLastWords}>
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {/* Quick start panel — only shown before any messages */}
      {!messages?.length && !streamingMessage && (
        <div className="border-b border-border bg-card/40">
          <div className="max-w-3xl mx-auto px-6 py-6 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Quick start</p>
              <h3 className="text-2xl font-serif font-bold text-foreground mt-1">
                Type one sentence about your day
              </h3>
              <p className="text-sm text-muted-foreground mt-1">See your words in Chinese within seconds</p>
            </div>

            <div className="flex gap-2">
              <Input
                value={quickStartText}
                onChange={(e) => { setQuickStartText(e.target.value); setQuickStartError(""); }}
                onKeyDown={(e) => e.key === "Enter" && handleQuickStart()}
                placeholder="e.g. I go to school and eat lunch with friends…"
                className="bg-background flex-1"
              />
              <Button
                onClick={handleQuickStart}
                disabled={!quickStartText.trim() || isQuickStartSubmitting}
                className="gap-2 shrink-0"
              >
                {isQuickStartSubmitting
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <ArrowRight className="w-4 h-4" />}
                Turn into Chinese
              </Button>
            </div>

            {quickStartError && (
              <p className="text-sm text-muted-foreground">{quickStartError}</p>
            )}

            {quickStartResult ? (
              <Card className="p-5 bg-background border-primary/20 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="space-y-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">You said</p>
                    <p className="text-lg font-serif italic text-foreground mt-1">"{quickStartResult.source}"</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Chinese</p>
                    <p className="text-4xl font-bold text-primary mt-1">{quickStartResult.chinese}</p>
                    {quickStartResult.pinyin && (
                      <p className="text-sm text-muted-foreground mt-1">{quickStartResult.pinyin}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickStartResult.mappings.map((m) => (
                      <span key={m.en} className="text-sm px-3 py-1 rounded-full bg-secondary text-secondary-foreground">
                        {m.en} → {m.zh}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" onClick={() => setLocation("/app/vocab")} className="gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Learn these words
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => setShowShareCard(true)}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="gap-1.5"
                      onClick={() => { setQuickStartResult(null); setQuickStartText(""); }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Try another sentence
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <div className="flex gap-4 flex-wrap">
                {["I drink coffee every morning", "I go to school with my friends", "I work at home and cook dinner"].map(ex => (
                  <button
                    key={ex}
                    className="text-xs text-muted-foreground hover:text-foreground border border-border/50 rounded-full px-3 py-1.5 transition-colors hover:border-primary/30 hover:bg-primary/5"
                    onClick={() => setQuickStartText(ex)}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chat header */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-card/50 backdrop-blur sticky top-0 z-10">
        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground">Language Assessment</h2>
          <p className="text-sm text-muted-foreground">Chat to extract your vocabulary</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end gap-1">
            <span className="text-sm font-medium text-primary">{vocabCount} Words Extracted</span>
            <div className="w-32 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (vocabCount / 20) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground/70">From your conversations</span>
          </div>
          {canGenerateLesson && (
            <Button onClick={() => setLocation("/app/lessons")} size="sm" className="gap-2">
              <Sparkles className="w-4 h-4" />
              Generate Lesson
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1 p-6">
        <div className="max-w-3xl mx-auto space-y-6 pb-20">
          {messages?.length === 0 && !streamingMessage && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                <Bot className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-medium text-foreground">Or just start chatting below</h3>
              <p className="text-muted-foreground max-w-md mx-auto mt-2">
                Tell me about your day, your work, or your habits. I'll extract your vocabulary as we talk.
              </p>
            </div>
          )}

          {messages?.map((msg, idx) => {
            const isRecallPromptSlot = msg.role === "assistant" && (idx + 1) % 6 === 5 && recallWord;
            return (
              <div key={msg.id}>
                <div className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                    {msg.role === "user" ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <Card className={`p-4 max-w-[80%] ${msg.role === "user" ? "bg-primary text-primary-foreground border-transparent" : "bg-card"}`}>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </Card>
                </div>
                {isRecallPromptSlot && (
                  <div className="mt-4 flex justify-center">
                    <div className="bg-primary/5 border border-primary/15 rounded-xl px-5 py-3 text-sm text-foreground flex items-center gap-3">
                      <span className="text-primary text-base">💡</span>
                      <span>
                        You used <strong>"{recallWord.word}"</strong> — that's{" "}
                        <strong className="text-primary">{recallWord.chineseTranslation}</strong> in Chinese
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {streamingMessage && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-secondary text-secondary-foreground">
                <Bot className="w-4 h-4" />
              </div>
              <Card className="p-4 max-w-[80%] bg-card">
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{streamingMessage}</p>
                <span className="inline-block w-1.5 h-4 bg-primary animate-pulse ml-1 align-middle" />
              </Card>
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      <div className="p-4 border-t border-border bg-card/80 backdrop-blur sticky bottom-0">
        <div className="max-w-3xl mx-auto flex gap-2 items-center">
          <Input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSendText()}
            placeholder="Type your message..."
            className="flex-1 bg-background"
            disabled={isSending || isRecording}
          />
          <Button
            variant="outline"
            size="icon"
            className={`shrink-0 ${isRecording ? "text-destructive border-destructive animate-pulse" : ""}`}
            onClick={toggleRecording}
            disabled={isSending}
          >
            {isRecording ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </Button>
          <Button
            onClick={handleSendText}
            disabled={!inputText.trim() || isSending || isRecording}
            className="shrink-0"
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
