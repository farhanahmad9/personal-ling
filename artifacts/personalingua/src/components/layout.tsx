import { Link, useLocation } from "wouter";
import { MessageSquare, BookOpen, GraduationCap, TrendingUp, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStreak } from "@/hooks/use-streak";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { streak, goalProgress, goalComplete } = useStreak();

  const navItems = [
    { href: "/app", label: "Chat", icon: MessageSquare },
    { href: "/app/vocab", label: "Vocabulary", icon: BookOpen },
    { href: "/app/lessons", label: "Lessons", icon: GraduationCap },
    { href: "/app/progress", label: "Progress", icon: TrendingUp },
  ];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
        <div className="p-6">
          <Link href="/">
            <div className="cursor-pointer group">
              <h1 className="text-xl font-serif font-bold text-primary tracking-tight group-hover:opacity-80 transition-opacity">
                PersonaLingua
              </h1>
              <p className="text-xs text-muted-foreground mt-1 tracking-wide">
                Your Personal Lexicon
              </p>
            </div>
          </Link>
        </div>

        {/* Streak + Daily Goal widget */}
        <div className="mx-4 mb-4 rounded-xl border border-border/60 bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base" role="img" aria-label="fire">🔥</span>
              <span className="text-sm font-bold text-foreground">
                Day {streak > 0 ? streak : "—"}
              </span>
            </div>
            {goalComplete && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-green-600">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Done!
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] text-muted-foreground font-medium">Today: Learn 5 words</span>
              <span className="text-[11px] font-semibold text-primary">{goalProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  goalComplete ? "bg-green-500" : "bg-primary"
                )}
                style={{ width: `${goalProgress}%` }}
              />
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/app" && location.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors cursor-pointer text-sm font-medium",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <Link href="/">
            <div className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer px-2 py-1">
              <span>←</span> Back to home
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto w-full h-full">
          {children}
        </div>
      </main>
    </div>
  );
}
