import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";

import LandingPage from "@/pages/landing";
import ChatPage from "@/pages/chat";
import VocabPage from "@/pages/vocab";
import LessonsPage from "@/pages/lessons";
import LessonDetailPage from "@/pages/lesson-detail";
import ProgressPage from "@/pages/progress";

const queryClient = new QueryClient();

function AppPage({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  return (
    <Layout>
      <div key={location} className="h-full w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
        {children}
      </div>
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/app">
        <AppPage><ChatPage /></AppPage>
      </Route>
      <Route path="/app/vocab">
        <AppPage><VocabPage /></AppPage>
      </Route>
      <Route path="/app/lessons">
        <AppPage><LessonsPage /></AppPage>
      </Route>
      <Route path="/app/lessons/:id">
        <AppPage><LessonDetailPage /></AppPage>
      </Route>
      <Route path="/app/progress">
        <AppPage><ProgressPage /></AppPage>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
