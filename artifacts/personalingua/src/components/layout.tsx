import { Link, useLocation } from "wouter";
import { MessageSquare, BookOpen, GraduationCap, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Chat", icon: MessageSquare },
    { href: "/vocab", label: "Vocabulary", icon: BookOpen },
    { href: "/lessons", label: "Lessons", icon: GraduationCap },
    { href: "/progress", label: "Progress", icon: TrendingUp },
  ];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
        <div className="p-6">
          <h1 className="text-xl font-serif font-bold text-primary tracking-tight">
            PersonaLingua
          </h1>
          <p className="text-xs text-muted-foreground mt-1 tracking-wide">
            Your Personal Lexicon
          </p>
        </div>

        <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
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
