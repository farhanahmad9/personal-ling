import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  MessageSquare, 
  BrainCircuit, 
  GraduationCap, 
  Mic, 
  Activity, 
  BookOpen, 
  ShieldCheck, 
  Lock, 
  Key, 
  Building, 
  Star,
  ArrowRight
} from "lucide-react";

function useIntersectionCounter(end: number, duration: number = 2000) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          let start = 0;
          const increment = end / (duration / 16);
          const timer = setInterval(() => {
            start += increment;
            if (start >= end) {
              setCount(end);
              clearInterval(timer);
            } else {
              setCount(Math.floor(start));
            }
          }, 16);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);

  return { count, ref };
}

export default function LandingPage() {
  const wordsExtracted = useIntersectionCounter(1000);
  const learners = useIntersectionCounter(50000);

  return (
    <div className="min-h-screen bg-background font-sans selection:bg-primary/20 overflow-x-hidden">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-serif font-bold text-xl">
                P
              </div>
              <span className="font-serif font-bold text-xl tracking-tight">PersonaLingua</span>
            </div>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/app">
              <Button variant="ghost" className="hidden sm:inline-flex">Sign In</Button>
            </Link>
            <Link href="/app">
              <Button>Start Free</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-24 pb-32 lg:pt-36 lg:pb-40 overflow-hidden">
        {/* Subtle animated background characters */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-[0.03] text-primary select-none flex flex-wrap justify-between items-start gap-20 p-10 animate-pulse" style={{ animationDuration: '8s' }}>
          <span className="text-6xl transform rotate-12">你好</span>
          <span className="text-8xl transform -rotate-6 mt-20">世界</span>
          <span className="text-7xl transform rotate-45 ml-40">学习</span>
          <span className="text-9xl transform -rotate-12 mt-40">语言</span>
          <span className="text-5xl transform rotate-180">朋友</span>
          <span className="text-7xl transform rotate-90 mt-60">未来</span>
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
            <div className="flex-1 text-center lg:text-left">
              <Badge className="mb-6 animate-in fade-in slide-in-from-bottom-4 duration-700">Language Learning 2.0</Badge>
              <h1 className="text-5xl lg:text-7xl font-serif font-bold leading-tight tracking-tight text-foreground mb-6 animate-in fade-in slide-in-from-bottom-5 duration-700 delay-100">
                The Language Engine That Studies <span className="text-primary italic">You</span> First
              </h1>
              <p className="text-lg lg:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto lg:mx-0 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-200 leading-relaxed">
                PersonaLingua learns your English vocabulary through real conversation, then builds a personalized Chinese curriculum from the words you actually use. Not textbooks. Not flashcards. You.
              </p>
              <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start animate-in fade-in slide-in-from-bottom-7 duration-700 delay-300">
                <Link href="/app">
                  <Button size="lg" className="w-full sm:w-auto text-lg h-14 px-8 gap-2 group">
                    Start Learning Free
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
                <Button size="lg" variant="ghost" className="w-full sm:w-auto text-lg h-14 px-8" onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>
                  See How It Works
                </Button>
              </div>
            </div>
            
            <div className="flex-1 w-full max-w-lg lg:max-w-none animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-500">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-border/50 bg-card aspect-[4/3] flex">
                <div className="w-1/2 border-r border-border flex flex-col p-4 bg-background/50 backdrop-blur gap-3">
                  <div className="bg-primary/10 text-primary self-end p-3 rounded-2xl rounded-tr-sm text-sm max-w-[85%]">
                    I usually get a latte and read a book on the train.
                  </div>
                  <div className="bg-secondary text-secondary-foreground self-start p-3 rounded-2xl rounded-tl-sm text-sm max-w-[85%]">
                    That sounds relaxing. Let's learn these words!
                  </div>
                </div>
                <div className="w-1/2 relative">
                  <img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600" alt="Person typing on laptop" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-background/20 p-6 flex flex-col justify-end">
                    <div className="bg-background/90 backdrop-blur rounded-xl p-4 shadow-lg border border-border/50">
                      <p className="text-xl font-bold text-foreground">拿铁</p>
                      <p className="text-sm text-primary font-medium">ná tiě</p>
                      <p className="text-xs text-muted-foreground mt-1">latte</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <section className="py-12 bg-secondary/30 border-y border-border/50">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div ref={wordsExtracted.ref}>
              <h3 className="text-4xl font-serif font-bold text-foreground mb-2">{wordsExtracted.count}M+</h3>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Words Extracted</p>
            </div>
            <div ref={learners.ref}>
              <h3 className="text-4xl font-serif font-bold text-foreground mb-2">{learners.count.toLocaleString()}+</h3>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Learners Worldwide</p>
            </div>
            <div>
              <h3 className="text-4xl font-serif font-bold text-foreground mb-2">4.9 / 5</h3>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Average Rating</p>
            </div>
            <div>
              <h3 className="text-4xl font-serif font-bold text-foreground mb-2">98%</h3>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Personalization</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 lg:py-32">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16 lg:mb-24">
            <h2 className="text-3xl lg:text-5xl font-serif font-bold text-foreground mb-6">How PersonaLingua Works</h2>
            <p className="text-lg text-muted-foreground">A radical new approach to language learning. We don't give you a textbook. We turn your life into one.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-12 relative">
            {/* Desktop connecting line */}
            <div className="hidden md:block absolute top-12 left-1/6 right-1/6 h-0.5 bg-primary/20" />
            
            {[
              {
                icon: MessageSquare,
                title: "Chat Naturally",
                desc: "Have a real conversation with our AI. Talk about your day, your work, your hobbies. No tests. No pressure."
              },
              {
                icon: BrainCircuit,
                title: "We Study You",
                desc: "Our engine extracts your unique vocabulary fingerprint — the words you actually use — and builds your personal lexicon."
              },
              {
                icon: GraduationCap,
                title: "Learn YOUR Words in Chinese",
                desc: "Get personalized lessons built exclusively from your vocabulary. Every word you see, you already know in English."
              }
            ].map((step, i) => (
              <div key={i} className="relative z-10 flex flex-col items-center text-center">
                <div className="w-24 h-24 bg-background rounded-2xl border-2 border-primary/20 flex items-center justify-center mb-6 shadow-xl shadow-primary/5 text-primary rotate-3 hover:rotate-0 transition-transform">
                  <step.icon className="w-10 h-10" />
                </div>
                <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold text-sm mb-4">
                  {i + 1}
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">{step.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl lg:text-4xl font-serif font-bold text-foreground mb-6">Everything you need to reach fluency</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: MessageSquare, title: "Streaming AI Conversations", desc: "Real-time responses from GPT, just like talking to a friend." },
              { icon: Mic, title: "Voice Input", desc: "Speak naturally, we transcribe and learn from how you talk." },
              { icon: Activity, title: "Personal Vocabulary Fingerprint", desc: "Up to 1000 words extracted from your unique speech patterns." },
              { icon: BookOpen, title: "Spaced Repetition Quizzes", desc: "Personalized quizzes on your words, not generic vocabulary lists." },
              { icon: BrainCircuit, title: "Instant Chinese + Pinyin", desc: "Every word gets its Chinese translation and pronunciation automatically." },
              { icon: GraduationCap, title: "Progress Tracking", desc: "Watch your mastery grow lesson by lesson." }
            ].map((feature, i) => (
              <Card key={i} className="group hover:-translate-y-1 hover:border-primary/50 transition-all duration-300 bg-background/50 backdrop-blur">
                <CardContent className="p-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <feature.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 lg:py-32">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl lg:text-5xl font-serif font-bold text-center text-foreground mb-16">Loved by learners</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                text: "After 3 weeks, I realized I was learning the Chinese words for things I talk about every day — coffee, commute, my cat. It clicked instantly.",
                name: "Sarah K.",
                role: "Product Manager"
              },
              {
                text: "I tried Duolingo for 2 years. PersonaLingua got me to hold a basic conversation in 6 weeks. The personalization is real.",
                name: "James L.",
                role: "Software Engineer"
              },
              {
                text: "The vocabulary fingerprint feature is genius. It knows I talk a lot about cooking and fitness, so my lessons are full of those words.",
                name: "Mei W.",
                role: "Chef"
              }
            ].map((t, i) => (
              <Card key={i} className="bg-card border-border shadow-sm">
                <CardContent className="p-8">
                  <div className="flex gap-1 text-primary mb-6">
                    {[...Array(5)].map((_, j) => <Star key={j} className="w-5 h-5 fill-current" />)}
                  </div>
                  <p className="text-lg italic text-foreground mb-6">"{t.text}"</p>
                  <div>
                    <p className="font-bold text-foreground">{t.name}</p>
                    <p className="text-sm text-muted-foreground">{t.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Badges */}
      <section className="py-12 border-t border-border bg-background">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-center gap-4 lg:gap-8 opacity-70 grayscale hover:grayscale-0 transition-all duration-500">
            {[
              { icon: ShieldCheck, text: "SOC 2 Certified" },
              { icon: Lock, text: "GDPR Compliant" },
              { icon: Key, text: "256-bit Encryption" },
              { icon: Building, text: "Trusted by Fortune 500" },
              { icon: Activity, text: "99.9% Uptime" }
            ].map((badge, i) => (
              <div key={i} className="flex items-center gap-2 px-4 py-2 bg-secondary rounded-full text-sm font-medium text-secondary-foreground">
                <badge.icon className="w-4 h-4" />
                {badge.text}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 lg:py-32 bg-foreground text-background">
        <div className="container mx-auto px-4 text-center max-w-3xl">
          <h2 className="text-4xl lg:text-5xl font-serif font-bold mb-6">Ready to learn the language your way?</h2>
          <p className="text-xl text-background/80 mb-10">Join 50,000+ learners who chose personalization over generic curricula.</p>
          <Link href="/app">
            <Button size="lg" variant="default" className="text-lg h-14 px-10 bg-primary text-primary-foreground hover:bg-primary/90 mb-4">
              Start for Free
            </Button>
          </Link>
          <p className="text-sm text-background/60">No credit card required. Start chatting in 30 seconds.</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-border/20 bg-foreground text-background/80">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-primary rounded text-primary-foreground font-serif font-bold text-sm flex items-center justify-center">
              P
            </div>
            <span className="font-serif font-bold">PersonaLingua</span>
            <span className="text-sm border-l border-background/20 pl-2 ml-2">Your Personal Lexicon</span>
          </div>
          <p className="text-sm">© 2026 PersonaLingua. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

// Inline Badge component for hero
function Badge({ children, className }: { children: React.ReactNode, className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-primary/10 text-primary ${className}`}>
      {children}
    </span>
  );
}
