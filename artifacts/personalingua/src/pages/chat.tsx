import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useListOpenaiConversations, getListOpenaiConversationsQueryKey, useCreateOpenaiConversation, useListOpenaiMessages, getListOpenaiMessagesQueryKey, useExtractVocabulary, useGetVocabularyStats, getGetVocabularyStatsQueryKey } from "@workspace/api-client-react";
import { useVoiceStream } from "@workspace/integrations-openai-ai-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mic, Send, StopCircle, Bot, User as UserIcon, Loader2, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";

export default function ChatPage() {
  const { userId, isInitializing } = useAuth();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const [conversationId, setConversationId] = useState<number | null>(null);
  const [inputText, setInputText] = useState("");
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

  const createConv = useCreateOpenaiConversation();
  const extractVocab = useExtractVocabulary();

  const { data: messages, isLoading: isMessagesLoading } = useListOpenaiMessages(
    conversationId || 0,
    { query: { enabled: !!conversationId, queryKey: getListOpenaiMessagesQueryKey(conversationId || 0) } }
  );

  const streamVoice = useVoiceStream({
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

    try {
      // Optimistically add user message? Not easily without local state, let's just wait for stream
      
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
        const lines = chunk.split("\n\n").filter(Boolean);
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6);
            if (dataStr === "[DONE]") continue;
            try {
              const data = JSON.parse(dataStr);
              if (data.content) {
                assistantText += data.content;
                setStreamingMessage(assistantText);
              }
              if (data.done) {
                break;
              }
            } catch (e) {
              console.error("Error parsing SSE:", e);
            }
          }
        }
      }

      setStreamingMessage("");
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(conversationId) });
      extractVocab.mutate({ data: { userId, conversationId } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetVocabularyStatsQueryKey({ userId }) });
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
    } else {
      if (!conversationId) return;
      setIsRecording(true);
      try {
        // We'd need to capture blob. This requires integrating with useVoiceRecorder
        // For simplicity and since we only have streamVoice here, let's assume we capture via standard APIs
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
          
          // Use streamVoice to handle the SSE response if possible, or just raw fetch
          const response = await fetch(`/api/openai/conversations/${conversationId}/voice-messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio: base64Audio, userId }),
          });

          // SSE handling for voice (transcripts)
          if (!response.body) return;
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let transcript = "";
          
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n\n").filter(Boolean);
            
            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.type === "transcript") {
                    transcript += data.data;
                    setStreamingMessage(transcript);
                  }
                  // We could play audio here if we had the buffers
                } catch(e) {}
              }
            }
          }
          
          setStreamingMessage("");
          queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(conversationId!) });
          extractVocab.mutate({ data: { userId: userId!, conversationId: conversationId! } });
        };
        
        mediaRecorder.start();
        setTimeout(() => { if (mediaRecorder.state === "recording") mediaRecorder.stop() }, 10000);
        
      } catch (e) {
        console.error(e);
        setIsRecording(false);
      }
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

  return (
    <div className="flex flex-col h-full bg-background relative">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-card/50 backdrop-blur sticky top-0 z-10">
        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground">Language Assessment</h2>
          <p className="text-sm text-muted-foreground">Chat to extract your vocabulary</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end gap-1">
            <span className="text-sm font-medium text-primary">{vocabCount} Words Extracted</span>
            <div className="w-32 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (vocabCount / 20) * 100)}%` }} />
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
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                <Bot className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-medium text-foreground">Welcome to PersonaLingua</h3>
              <p className="text-muted-foreground max-w-md mx-auto mt-2">
                I'm your personal language engine. Let's start with a casual chat. What do you do for work, and what do you enjoy doing in your free time?
              </p>
            </div>
          )}

          {messages?.map((msg) => (
            <div key={msg.id} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                {msg.role === "user" ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <Card className={`p-4 max-w-[80%] ${msg.role === "user" ? "bg-primary text-primary-foreground border-transparent" : "bg-card"}`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              </Card>
            </div>
          ))}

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
