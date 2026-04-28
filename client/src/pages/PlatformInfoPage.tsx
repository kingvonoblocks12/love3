// @ts-nocheck
import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { Globe, Mail, Save, Loader2, Newspaper, Moon, Image, Palette, Upload, DollarSign, Plus, X } from "lucide-react";
import { SiFacebook, SiWhatsapp, SiTelegram } from "react-icons/si";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type InsertPlatformInfo } from "@shared/schema";
import { useState } from "react";

export default function PlatformInfoPage() {
  const { t, language } = useLanguage();
  const isRTL = language === "ar";
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [newTickerItem, setNewTickerItem] = useState("");

  const { data: info, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/platform-info"],
  });

  const form = useForm<InsertPlatformInfo>({
    defaultValues: {
      platformName: "Express sms",
      platformSubtitle: "International SMS Platform",
      contactEmail: "",
      contactEmailVisible: false,
      facebookUrl: "",
      facebookVisible: false,
      whatsappNumber: "",
      whatsappVisible: false,
      telegramUsername: "",
      telegramVisible: false,
      sidebarTickerText: "",
      sidebarTickerEnabled: false,
      ramadanMode: false,
      loginBackgroundType: "default",
      loginBackgroundImage: "",
      loginGradientColor1: "#0a1520",
      loginGradientColor2: "#1a2332",
      customExchangeRate: "",
    },
  });

  useEffect(() => {
    if (info && info.id) {
      form.reset({
        platformName: info.platformName || "Express sms",
        platformSubtitle: info.platformSubtitle || "International SMS Platform",
        contactEmail: info.contactEmail || "",
        contactEmailVisible: info.contactEmailVisible ?? false,
        facebookUrl: info.facebookUrl || "",
        facebookVisible: info.facebookVisible ?? false,
        whatsappNumber: info.whatsappNumber || "",
        whatsappVisible: info.whatsappVisible ?? false,
        telegramUsername: info.telegramUsername || "",
        telegramVisible: info.telegramVisible ?? false,
        sidebarTickerText: info.sidebarTickerText || "",
        sidebarTickerEnabled: info.sidebarTickerEnabled ?? false,
        ramadanMode: info.ramadanMode ?? false,
        loginBackgroundType: info.loginBackgroundType || "default",
        loginBackgroundImage: info.loginBackgroundImage || "",
        loginGradientColor1: info.loginGradientColor1 || "#0a1520",
        loginGradientColor2: info.loginGradientColor2 || "#1a2332",
        customExchangeRate: info.customExchangeRate || "",
      });
    }
  }, [info, form]);

  const saveMutation = useMutation({
    mutationFn: async (data: InsertPlatformInfo) => {
      const res = await apiRequest("PUT", "/api/admin/platform-info", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/platform-info"] });
      queryClient.invalidateQueries({ queryKey: ["/api/platform-info"] });
      toast({
        title: t("success") || "Success",
        description: t("platformInfoSaved") || "Platform information saved successfully",
      });
    },
    onError: () => {
      toast({
        title: t("error") || "Error",
        description: t("platformInfoSaveError") || "Failed to save platform information",
        variant: "destructive",
      });
    },
  });

  const handleUploadBackground = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("background", file);
      const res = await fetch("/api/admin/login-background", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const result = await res.json();
      if (res.ok) {
        form.setValue("loginBackgroundImage", result.path);
        form.setValue("loginBackgroundType", "image");
        queryClient.invalidateQueries({ queryKey: ["/api/admin/platform-info"] });
        queryClient.invalidateQueries({ queryKey: ["/api/platform-info"] });
        toast({ title: t("success") || "Success", description: "Background uploaded successfully" });
      } else {
        toast({ title: t("error") || "Error", description: result.message, variant: "destructive" });
      }
    } catch {
      toast({ title: t("error") || "Error", description: "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = (data: InsertPlatformInfo) => {
    const cleanData = {
      ...data,
      contactEmail: data.contactEmail || "",
      facebookUrl: data.facebookUrl || "",
      whatsappNumber: data.whatsappNumber || "",
      telegramUsername: data.telegramUsername || "",
      contactEmailVisible: data.contactEmailVisible ?? false,
      facebookVisible: data.facebookVisible ?? false,
      whatsappVisible: data.whatsappVisible ?? false,
      telegramVisible: data.telegramVisible ?? false,
      sidebarTickerText: data.sidebarTickerText || "",
      sidebarTickerEnabled: data.sidebarTickerEnabled ?? false,
      ramadanMode: data.ramadanMode ?? false,
      loginBackgroundType: data.loginBackgroundType || "default",
      loginBackgroundImage: data.loginBackgroundImage || "",
      loginGradientColor1: data.loginGradientColor1 || "#0a1520",
      loginGradientColor2: data.loginGradientColor2 || "#1a2332",
      customExchangeRate: data.customExchangeRate || null,
    };
    saveMutation.mutate(cleanData);
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="p-3 lg:p-6 space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Globe className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold" data-testid="text-page-title">
              {t("platformInformation") || "Platform Information"}
            </h1>
            <p className="text-xs text-muted-foreground">Configure branding, links &amp; platform settings</p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Card className="border-border/40 shadow-sm">
              <CardHeader className="border-b border-border/40">
                <CardTitle className="text-sm font-semibold">{t("platformBranding") || "Platform Branding"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="platformName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("platformName") || "Platform Name"}</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="MSG" data-testid="input-platform-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="platformSubtitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("platformSubtitle") || "Platform Subtitle"}</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="International SMS Platform" data-testid="input-platform-subtitle" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("contactInformation") || "Contact Information"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-start gap-4">
                  <Mail className="h-5 w-5 text-muted-foreground mt-8 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <FormField
                      control={form.control}
                      name="contactEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("emailAddress") || "Email Address"}</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} type="email" placeholder="contact@example.com" data-testid="input-contact-email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="contactEmailVisible"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-email-visible" />
                          </FormControl>
                          <FormLabel className="!mt-0 text-sm text-muted-foreground">{t("showOnLoginPage") || "Show on login page"}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="border-t pt-5 flex items-start gap-4">
                  <SiFacebook className="h-5 w-5 text-blue-500 mt-8 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <FormField
                      control={form.control}
                      name="facebookUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Facebook</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="https://facebook.com/yourpage" data-testid="input-facebook-url" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="facebookVisible"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-facebook-visible" />
                          </FormControl>
                          <FormLabel className="!mt-0 text-sm text-muted-foreground">{t("showOnLoginPage") || "Show on login page"}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="border-t pt-5 flex items-start gap-4">
                  <SiWhatsapp className="h-5 w-5 text-green-500 mt-8 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <FormField
                      control={form.control}
                      name="whatsappNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>WhatsApp</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder={isRTL ? "رقم الهاتف أو رابط قناة واتساب" : "+1234567890 or channel link"} data-testid="input-whatsapp-number" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="whatsappVisible"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-whatsapp-visible" />
                          </FormControl>
                          <FormLabel className="!mt-0 text-sm text-muted-foreground">{t("showOnLoginPage") || "Show on login page"}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="border-t pt-5 flex items-start gap-4">
                  <SiTelegram className="h-5 w-5 text-amber-500 mt-8 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <FormField
                      control={form.control}
                      name="telegramUsername"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Telegram</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="@username" data-testid="input-telegram-username" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="telegramVisible"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-telegram-visible" />
                          </FormControl>
                          <FormLabel className="!mt-0 text-sm text-muted-foreground">{t("showOnLoginPage") || "Show on login page"}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Newspaper className="h-5 w-5 text-primary" />
                  {t("sidebarNewsTicker") || "Sidebar News Ticker"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="sidebarTickerEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-ticker-enabled" />
                      </FormControl>
                      <FormLabel className="!mt-0 text-sm">{t("enableNewsTicker") || "Enable News Ticker"}</FormLabel>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sidebarTickerText"
                  render={({ field }) => {
                    const items = (field.value || "").split("\n").map((s: string) => s.trim()).filter(Boolean);
                    const removeItem = (idx: number) => {
                      const newItems = items.filter((_: string, i: number) => i !== idx);
                      field.onChange(newItems.join("\n"));
                    };
                    const addItem = () => {
                      const trimmed = newTickerItem.trim();
                      if (!trimmed) return;
                      const newItems = [...items, trimmed];
                      field.onChange(newItems.join("\n"));
                      setNewTickerItem("");
                    };
                    return (
                      <FormItem>
                        <FormLabel>{t("tickerContent") || "Ticker Content"}</FormLabel>
                        <div className="space-y-3">
                          <div className="flex gap-2">
                            <Input
                              value={newTickerItem}
                              onChange={e => setNewTickerItem(e.target.value)}
                              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                              placeholder="e.g. Egypt Vodafone ( 0.025$ )"
                              className="text-sm rounded-lg"
                              data-testid="input-new-ticker-item"
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={addItem}
                              className="shrink-0 rounded-lg gap-1.5"
                              data-testid="button-add-ticker-item"
                            >
                              <Plus className="h-4 w-4" />
                              Add
                            </Button>
                          </div>
                          {items.length > 0 ? (
                            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                              {items.map((item: string, idx: number) => (
                                <div key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/50 border border-border/40 group">
                                  <Newspaper className="h-3 w-3 text-primary shrink-0" />
                                  <span className="text-sm flex-1 leading-tight">{item}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeItem(idx)}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive rounded p-0.5"
                                    data-testid={`button-remove-ticker-item-${idx}`}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-6 rounded-xl border border-dashed border-border/50 text-muted-foreground">
                              <Newspaper className="h-6 w-6 mx-auto mb-1.5 opacity-30" />
                              <p className="text-xs">No items yet. Add your first announcement above.</p>
                            </div>
                          )}
                          <FormControl>
                            <input type="hidden" {...field} value={field.value || ""} />
                          </FormControl>
                        </div>
                        <p className="text-xs text-muted-foreground">Items scroll one by one in the sidebar ticker.</p>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-500" />
                  {isRTL ? "سعر صرف الدولار" : "USD Exchange Rate"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="customExchangeRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{isRTL ? "سعر الدولار بالجنيه المصري" : "USD to EGP Rate"}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={isRTL ? "مثال: 50.85" : "e.g. 50.85"}
                          {...field}
                          value={field.value || ""}
                          data-testid="input-exchange-rate"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {isRTL
                    ? "اكتب سعر الدولار يدوي. لو سبتها فاضية هيستخدم السعر التلقائي من الإنترنت. السعر ده بيتطبق في بوت التليجرام كمان."
                    : "Set a custom USD/EGP rate. Leave empty to use the automatic rate from the internet. This rate also applies to the Telegram bot."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Moon className="h-5 w-5 text-amber-500" />
                  Ramadan Mode
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="ramadanMode"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-ramadan-mode" />
                      </FormControl>
                      <FormLabel className="!mt-0 text-sm">Enable Ramadan Mode</FormLabel>
                    </FormItem>
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  When enabled, decorative Ramadan elements (lanterns, crescent, stars, greeting banner) will appear on the login page.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Image className="h-5 w-5 text-primary" />
                  Login Page Background
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="loginBackgroundType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Background Type</FormLabel>
                      <Select value={field.value || "default"} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-bg-type">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="default">Default</SelectItem>
                          <SelectItem value="image">Custom Image</SelectItem>
                          <SelectItem value="gradient">Gradient</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                {form.watch("loginBackgroundType") === "image" && (
                  <div className="space-y-3">
                    <FormLabel>Upload Background Image</FormLabel>
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={uploading}
                        onClick={() => {
                          const input = document.createElement("input");
                          input.type = "file";
                          input.accept = "image/jpeg,image/png,image/webp";
                          input.onchange = (e) => {
                            const file = (e.target as HTMLInputElement).files?.[0];
                            if (file) handleUploadBackground(file);
                          };
                          input.click();
                        }}
                        data-testid="button-upload-bg"
                      >
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        {uploading ? "Uploading..." : "Upload Image"}
                      </Button>
                    </div>
                    {form.watch("loginBackgroundImage") && (
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground mb-2">Current background:</p>
                        <div
                          className="w-full h-32 rounded-md bg-cover bg-center border"
                          style={{ backgroundImage: `url('${form.watch("loginBackgroundImage")}')` }}
                          data-testid="img-bg-preview"
                        />
                      </div>
                    )}
                  </div>
                )}

                {form.watch("loginBackgroundType") === "gradient" && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="loginGradientColor1"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Color 1</FormLabel>
                            <FormControl>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={field.value || "#0a1520"}
                                  onChange={field.onChange}
                                  className="h-9 w-12 rounded cursor-pointer border"
                                  data-testid="input-gradient-color1"
                                />
                                <Input {...field} value={field.value || "#0a1520"} className="flex-1" data-testid="input-gradient-hex1" />
                              </div>
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="loginGradientColor2"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Color 2</FormLabel>
                            <FormControl>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={field.value || "#1a2332"}
                                  onChange={field.onChange}
                                  className="h-9 w-12 rounded cursor-pointer border"
                                  data-testid="input-gradient-color2"
                                />
                                <Input {...field} value={field.value || "#1a2332"} className="flex-1" data-testid="input-gradient-hex2" />
                              </div>
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                    <div
                      className="w-full h-20 rounded-md border"
                      style={{
                        background: `linear-gradient(135deg, ${form.watch("loginGradientColor1") || "#0a1520"}, ${form.watch("loginGradientColor2") || "#1a2332"})`,
                      }}
                      data-testid="div-gradient-preview"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="w-full"
              data-testid="button-save-platform-info"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {t("saveChanges") || "Save Changes"}
                </>
              )}
            </Button>
          </form>
        </Form>
      </div>
    </MainLayout>
  );
}
