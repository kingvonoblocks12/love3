import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { MonitorSmartphone, ExternalLink, Calendar } from "lucide-react";
import { format } from "date-fns";
import type { News } from "@shared/schema";

export default function CurrentWebsitesPage() {
  const { t } = useLanguage();

  const { data: websites = [], isLoading } = useQuery<News[]>({
    queryKey: ["/api/news", "website"],
    queryFn: async () => {
      const res = await fetch("/api/news?type=website", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  return (
    <MainLayout>
      <div className="p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <MonitorSmartphone className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl lg:text-2xl font-bold" data-testid="text-page-title">{t("currentWebsites")}</h1>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">{t("loading")}</p>
          </div>
        ) : websites.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <MonitorSmartphone className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">{t("noWebsites")}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {websites.map((website) => (
              <Card key={website.id} className="hover-elevate" data-testid={`card-website-${website.id}`}>
                <CardHeader>
                  <CardTitle className="text-lg flex items-start gap-2">
                    <MonitorSmartphone className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>{website.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">{website.content}</p>
                  
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>{t("publishedOn")}: {website.createdAt ? format(new Date(website.createdAt), "PPP") : "-"}</span>
                  </div>

                  {website.url && (
                    <Button asChild variant="outline" size="sm" className="w-full" data-testid={`button-visit-${website.id}`}>
                      <a href={website.url} target="_blank" rel="noopener noreferrer">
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
