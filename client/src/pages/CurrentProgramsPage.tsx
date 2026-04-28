import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { AppWindow, ExternalLink, Calendar } from "lucide-react";
import { format } from "date-fns";
import type { News } from "@shared/schema";

export default function CurrentProgramsPage() {
  const { t } = useLanguage();

  const { data: programs = [], isLoading } = useQuery<News[]>({
    queryKey: ["/api/news", "program"],
    queryFn: async () => {
      const res = await fetch("/api/news?type=program", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  return (
    <MainLayout>
      <div className="p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <AppWindow className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl lg:text-2xl font-bold" data-testid="text-page-title">{t("currentPrograms")}</h1>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">{t("loading")}</p>
          </div>
        ) : programs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <AppWindow className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">{t("noPrograms")}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((program) => (
              <Card key={program.id} className="hover-elevate" data-testid={`card-program-${program.id}`}>
                <CardHeader>
                  <CardTitle className="text-lg flex items-start gap-2">
                    <AppWindow className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>{program.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">{program.content}</p>
                  
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>{t("publishedOn")}: {program.createdAt ? format(new Date(program.createdAt), "PPP") : "-"}</span>
                  </div>

                  {program.url && (
                    <Button asChild variant="outline" size="sm" className="w-full" data-testid={`button-visit-${program.id}`}>
                      <a href={program.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        {t("visitLink")}
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
