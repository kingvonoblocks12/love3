import { useState } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Edit, Trash2, AppWindow, MonitorSmartphone, ExternalLink, Eye, EyeOff, Newspaper } from "lucide-react";
import { format } from "date-fns";
import type { News } from "@shared/schema";

export default function AdminNewsManagement() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<News | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    type: "program",
    url: "",
  });

  const { data: newsItems = [], isLoading } = useQuery<News[]>({
    queryKey: ["/api/news"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiRequest("POST", "/api/news", { ...data, createdBy: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/news"] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({ title: t("success"), description: t("newsAddedSuccess") });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      return apiRequest("PUT", `/api/news/${id}?adminId=${user?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/news"] });
      setEditingNews(null);
      resetForm();
      toast({ title: t("success"), description: t("newsUpdatedSuccess") });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return apiRequest("PATCH", `/api/news/${id}/toggle`, { isActive, adminId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/news"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/news/${id}?adminId=${user?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/news"] });
      toast({ title: t("success"), description: t("newsDeletedSuccess") });
    },
  });

  const resetForm = () => {
    setFormData({ title: "", content: "", type: "program", url: "" });
  };

  const handleSubmit = () => {
    if (!formData.title || !formData.content) return;
    if (editingNews) {
      updateMutation.mutate({ id: editingNews.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (news: News) => {
    setEditingNews(news);
    setFormData({
      title: news.title,
      content: news.content,
      type: news.type,
      url: news.url || "",
    });
  };

  const programNews = newsItems.filter((n) => n.type === "program");
  const websiteNews = newsItems.filter((n) => n.type === "website");

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Newspaper className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-page-title">{t("newsManagement")}</h1>
              <p className="text-xs text-muted-foreground">Create &amp; manage platform announcements</p>
            </div>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-news" onClick={() => { resetForm(); setEditingNews(null); }}>
                <Plus className="h-4 w-4 mr-2" />
                {t("addNews")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("addNews")}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">{t("newsTitle")}</label>
                  <Input
                    data-testid="input-news-title"
                    placeholder={t("enterNewsTitle")}
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">{t("newsContent")}</label>
                  <Textarea
                    data-testid="input-news-content"
                    placeholder={t("enterNewsContent")}
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    rows={4}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">{t("newsType")}</label>
                  <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                    <SelectTrigger data-testid="select-news-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="program">{t("program")}</SelectItem>
                      <SelectItem value="website">{t("website")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">{t("newsUrl")}</label>
                  <Input
                    data-testid="input-news-url"
                    placeholder={t("enterNewsUrl")}
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  />
                </div>
                <Button
                  data-testid="button-submit-news"
                  onClick={handleSubmit}
                  disabled={createMutation.isPending || !formData.title || !formData.content}
                  className="w-full"
                >
                  {createMutation.isPending ? t("adding") : t("add")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-3 lg:gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AppWindow className="h-5 w-5" />
                {t("currentPrograms")} ({programNews.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {programNews.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">{t("noPrograms")}</p>
              ) : (
                <div className="space-y-3">
                  {programNews.map((news) => (
                    <div key={news.id} className="p-3 border rounded-md space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{news.title}</h4>
                            <Badge variant={news.isActive ? "default" : "secondary"}>
                              {news.isActive ? t("active") : t("disabled")}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">{news.content}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            data-testid={`button-toggle-news-${news.id}`}
                            onClick={() => toggleMutation.mutate({ id: news.id, isActive: !news.isActive })}
                          >
                            {news.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            data-testid={`button-edit-news-${news.id}`}
                            onClick={() => handleEdit(news)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="icon" variant="ghost" data-testid={`button-delete-news-${news.id}`}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{t("confirmDelete")}</AlertDialogTitle>
                                <AlertDialogDescription>{t("deleteApiConfirmation")}</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteMutation.mutate(news.id)}>{t("delete")}</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      {news.url && (
                        <a href={news.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> {news.url}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MonitorSmartphone className="h-5 w-5" />
                {t("currentWebsites")} ({websiteNews.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {websiteNews.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">{t("noWebsites")}</p>
              ) : (
                <div className="space-y-3">
                  {websiteNews.map((news) => (
                    <div key={news.id} className="p-3 border rounded-md space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{news.title}</h4>
                            <Badge variant={news.isActive ? "default" : "secondary"}>
                              {news.isActive ? t("active") : t("disabled")}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">{news.content}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            data-testid={`button-toggle-news-${news.id}`}
                            onClick={() => toggleMutation.mutate({ id: news.id, isActive: !news.isActive })}
                          >
                            {news.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            data-testid={`button-edit-news-${news.id}`}
                            onClick={() => handleEdit(news)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="icon" variant="ghost" data-testid={`button-delete-news-${news.id}`}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{t("confirmDelete")}</AlertDialogTitle>
                                <AlertDialogDescription>{t("deleteApiConfirmation")}</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteMutation.mutate(news.id)}>{t("delete")}</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      {news.url && (
                        <a href={news.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> {news.url}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Dialog open={!!editingNews} onOpenChange={(open) => !open && setEditingNews(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("editNews")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">{t("newsTitle")}</label>
                <Input
                  data-testid="input-edit-news-title"
                  placeholder={t("enterNewsTitle")}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">{t("newsContent")}</label>
                <Textarea
                  data-testid="input-edit-news-content"
                  placeholder={t("enterNewsContent")}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  rows={4}
                />
              </div>
              <div>
                <label className="text-sm font-medium">{t("newsType")}</label>
                <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                  <SelectTrigger data-testid="select-edit-news-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="program">{t("program")}</SelectItem>
                    <SelectItem value="website">{t("website")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">{t("newsUrl")}</label>
                <Input
                  data-testid="input-edit-news-url"
                  placeholder={t("enterNewsUrl")}
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                />
              </div>
              <Button
                data-testid="button-update-news"
                onClick={handleSubmit}
                disabled={updateMutation.isPending || !formData.title || !formData.content}
                className="w-full"
              >
                {updateMutation.isPending ? t("loading") : t("edit")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
