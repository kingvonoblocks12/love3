import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { MainLayout } from "@/components/MainLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Bot, Save, Plus, Trash2, CreditCard, Eye, EyeOff, Loader2, Bell, Settings2, DollarSign, Clock, Calendar } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { TelegramBotConfig, PaymentMethod } from "@shared/schema";

function parse12hTo24h(hour: string, minute: string, period: string): string {
  let h = parseInt(hour);
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${minute}`;
}

function parse24hTo12h(time24: string): { hour: string; minute: string; period: string } {
  const [h, m] = time24.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return { hour: String(hour12), minute: String(m).padStart(2, "0"), period };
}

export default function TelegramBotSettingsPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showToken, setShowToken] = useState(false);
  const [botToken, setBotToken] = useState("");
  const [botUsername, setBotUsername] = useState("");
  const [isAddingPaymentMethod, setIsAddingPaymentMethod] = useState(false);
  const [newPaymentMethodName, setNewPaymentMethodName] = useState("");
  const [newPaymentMethodDescription, setNewPaymentMethodDescription] = useState("");
  const [newPaymentMethodCurrency, setNewPaymentMethodCurrency] = useState("EGP");
  const [adminTelegramId, setAdminTelegramId] = useState("");
  const [minAmount, setMinAmount] = useState("10");
  const [maxAmount, setMaxAmount] = useState("10000");
  const [minAmountUsd, setMinAmountUsd] = useState("20");
  const [maxAmountUsd, setMaxAmountUsd] = useState("1000");
  const [minAmountEgp, setMinAmountEgp] = useState("1000");
  const [maxAmountEgp, setMaxAmountEgp] = useState("10000");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDays, setScheduleDays] = useState<string[]>([]);
  const [scheduleStartTime, setScheduleStartTime] = useState("09:00");
  const [scheduleEndTime, setScheduleEndTime] = useState("17:00");
  const scheduleTimezone = "UTC";
  const [additionalAdminIds, setAdditionalAdminIds] = useState<string[]>([]);
  const [newAdminId, setNewAdminId] = useState("");

  const startParts = parse24hTo12h(scheduleStartTime);
  const [startHour, setStartHour] = useState(startParts.hour);
  const [startMinute, setStartMinute] = useState(startParts.minute);
  const [startPeriod, setStartPeriod] = useState(startParts.period);

  const endParts = parse24hTo12h(scheduleEndTime);
  const [endHour, setEndHour] = useState(endParts.hour);
  const [endMinute, setEndMinute] = useState(endParts.minute);
  const [endPeriod, setEndPeriod] = useState(endParts.period);

  const [currentUtcTime, setCurrentUtcTime] = useState("");
  const [countdown, setCountdown] = useState("");

  useEffect(() => {
    const p = parse24hTo12h(scheduleStartTime);
    setStartHour(p.hour);
    setStartMinute(p.minute);
    setStartPeriod(p.period);
  }, [scheduleStartTime]);

  useEffect(() => {
    const p = parse24hTo12h(scheduleEndTime);
    setEndHour(p.hour);
    setEndMinute(p.minute);
    setEndPeriod(p.period);
  }, [scheduleEndTime]);

  useEffect(() => {
    setScheduleStartTime(parse12hTo24h(startHour, startMinute, startPeriod));
  }, [startHour, startMinute, startPeriod]);

  useEffect(() => {
    setScheduleEndTime(parse12hTo24h(endHour, endMinute, endPeriod));
  }, [endHour, endMinute, endPeriod]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentUtcTime(
        `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}:${String(now.getUTCSeconds()).padStart(2, "0")}`
      );

      if (scheduleEnabled && scheduleDays.length > 0) {
        const dayMap: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
        const [startH, startM] = scheduleStartTime.split(":").map(Number);
        const [endH, endM] = scheduleEndTime.split(":").map(Number);
        const currentDay = now.getUTCDay();
        const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
        const startMinutes = startH * 60 + startM;
        const endMinutes = endH * 60 + endM;
        const currentDayName = Object.keys(dayMap).find(k => dayMap[k] === currentDay) || "";
        const isActiveDay = scheduleDays.includes(currentDayName);
        let isWithinHours: boolean;
        if (endMinutes > startMinutes) {
          isWithinHours = currentMinutes >= startMinutes && currentMinutes < endMinutes;
        } else {
          isWithinHours = currentMinutes >= startMinutes || currentMinutes < endMinutes;
        }

        if (isActiveDay && isWithinHours) {
          setCountdown("");
        } else {
          let daysAhead = 0;
          for (let i = 0; i <= 7; i++) {
            const checkDay = (currentDay + i) % 7;
            const checkDayName = Object.keys(dayMap).find(k => dayMap[k] === checkDay) || "";
            if (scheduleDays.includes(checkDayName)) {
              if (i === 0 && currentMinutes < startMinutes) {
                daysAhead = 0;
                break;
              } else if (i > 0) {
                daysAhead = i;
                break;
              }
            }
          }
          const nextStart = new Date(now);
          nextStart.setUTCDate(nextStart.getUTCDate() + daysAhead);
          nextStart.setUTCHours(startH, startM, 0, 0);
          const diff = nextStart.getTime() - now.getTime();
          if (diff > 0) {
            const totalSec = Math.floor(diff / 1000);
            const hh = String(Math.floor(totalSec / 3600)).padStart(2, "0");
            const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
            const ss = String(totalSec % 60).padStart(2, "0");
            setCountdown(`${hh}:${mm}:${ss}`);
          } else {
            setCountdown("");
          }
        }
      } else {
        setCountdown("");
      }
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, [scheduleEnabled, scheduleDays, scheduleStartTime, scheduleEndTime]);

  const { data: botConfig, isLoading: isLoadingConfig } = useQuery<TelegramBotConfig | null>({
    queryKey: ['/api/telegram-bot-config'],
  });

  const { data: paymentMethods, isLoading: isLoadingMethods } = useQuery<PaymentMethod[]>({
    queryKey: ['/api/payment-methods'],
  });

  useEffect(() => {
    if (botConfig) {
      if (botConfig.botToken) setBotToken(botConfig.botToken);
      if (botConfig.botUsername) setBotUsername(botConfig.botUsername);
      if (botConfig.adminTelegramId) setAdminTelegramId(botConfig.adminTelegramId);
      if (botConfig.minAmount) setMinAmount(botConfig.minAmount);
      if (botConfig.maxAmount) setMaxAmount(botConfig.maxAmount);
      if (botConfig.minAmountUsd) setMinAmountUsd(botConfig.minAmountUsd);
      if (botConfig.maxAmountUsd) setMaxAmountUsd(botConfig.maxAmountUsd);
      if (botConfig.minAmountEgp) setMinAmountEgp(botConfig.minAmountEgp);
      if (botConfig.maxAmountEgp) setMaxAmountEgp(botConfig.maxAmountEgp);
      if (botConfig.notificationsEnabled !== null && botConfig.notificationsEnabled !== undefined) {
        setNotificationsEnabled(botConfig.notificationsEnabled);
      }
      if (botConfig.scheduleEnabled !== null && botConfig.scheduleEnabled !== undefined) {
        setScheduleEnabled(botConfig.scheduleEnabled);
      }
      if (botConfig.scheduleDays) setScheduleDays(botConfig.scheduleDays);
      if (botConfig.scheduleStartTime) setScheduleStartTime(botConfig.scheduleStartTime);
      if (botConfig.scheduleEndTime) setScheduleEndTime(botConfig.scheduleEndTime);
      if (botConfig.additionalAdminIds) setAdditionalAdminIds(botConfig.additionalAdminIds.filter(Boolean) as string[]);
    }
  }, [botConfig]);

  const saveBotConfigMutation = useMutation({
    mutationFn: async (data: { 
      botToken: string; 
      botUsername: string; 
      adminTelegramId?: string;
      minAmount?: string;
      maxAmount?: string;
      minAmountUsd?: string;
      maxAmountUsd?: string;
      minAmountEgp?: string;
      maxAmountEgp?: string;
      notificationsEnabled?: boolean;
      scheduleEnabled?: boolean;
      scheduleDays?: string[];
      scheduleStartTime?: string;
      scheduleEndTime?: string;
      scheduleTimezone?: string;
      additionalAdminIds?: string[];
    }) => {
      return apiRequest('POST', `/api/telegram-bot-config?adminId=${user?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/telegram-bot-config'] });
      toast({ title: t("success"), description: t("botConfigSaved") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("failedToSaveBotConfig"), variant: "destructive" });
    },
  });

  const createPaymentMethodMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string; currency?: string }) => {
      return apiRequest('POST', `/api/payment-methods?adminId=${user?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/payment-methods'] });
      setIsAddingPaymentMethod(false);
      setNewPaymentMethodName("");
      setNewPaymentMethodDescription("");
      setNewPaymentMethodCurrency("EGP");
      toast({ title: t("success"), description: t("paymentMethodAdded") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("failedToAddPaymentMethod"), variant: "destructive" });
    },
  });

  const togglePaymentMethodMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return apiRequest('PATCH', `/api/payment-methods/${id}/toggle?adminId=${user?.id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/payment-methods'] });
    },
  });

  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/payment-methods/${id}?adminId=${user?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/payment-methods'] });
      toast({ title: t("success"), description: t("paymentMethodDeleted") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("failedToDeletePaymentMethod"), variant: "destructive" });
    },
  });

  const handleSaveBotConfig = () => {
    if (!botToken.trim() || !botUsername.trim()) {
      toast({ title: t("error"), description: t("fillAllFields"), variant: "destructive" });
      return;
    }
    saveBotConfigMutation.mutate({ 
      botToken: botToken.trim(), 
      botUsername: botUsername.trim().replace('@', ''),
      adminTelegramId: adminTelegramId.trim() || undefined,
      minAmount: minAmount,
      maxAmount: maxAmount,
      minAmountUsd: minAmountUsd,
      maxAmountUsd: maxAmountUsd,
      minAmountEgp: minAmountEgp,
      maxAmountEgp: maxAmountEgp,
      notificationsEnabled: notificationsEnabled,
      scheduleEnabled: scheduleEnabled,
      scheduleDays: scheduleDays,
      scheduleStartTime: scheduleStartTime,
      scheduleEndTime: scheduleEndTime,
      scheduleTimezone: scheduleTimezone,
      additionalAdminIds: additionalAdminIds.filter(id => id.trim()),
    });
  };

  const handleAddPaymentMethod = () => {
    if (!newPaymentMethodName.trim()) {
      toast({ title: t("error"), description: t("enterPaymentMethodName"), variant: "destructive" });
      return;
    }
    createPaymentMethodMutation.mutate({
      name: newPaymentMethodName.trim(),
      description: newPaymentMethodDescription.trim() || undefined,
      currency: newPaymentMethodCurrency,
    });
  };

  if (isLoadingConfig || isLoadingMethods) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
        dir={isRTL ? "rtl" : "ltr"}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold" data-testid="text-page-title">{t("telegramBotSettings")}</h1>
            <p className="text-xs text-muted-foreground">Configure Telegram bot integration &amp; payment methods</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="border-b border-border/40">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="h-5 w-5 text-primary" />
              {t("botConfiguration")}
            </CardTitle>
            <CardDescription>{t("botConfigDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="botToken">{t("botApiToken")} *</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="botToken"
                    type={showToken ? "text" : "password"}
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                    data-testid="input-bot-token"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setShowToken(!showToken)}
                  data-testid="button-toggle-token-visibility"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="botUsername">{t("botUsername")} *</Label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">@</span>
                <Input
                  id="botUsername"
                  value={botUsername}
                  onChange={(e) => setBotUsername(e.target.value)}
                  placeholder="SMSPanelCreditBot"
                  data-testid="input-bot-username"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-4 flex-wrap">
              {botConfig && (
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${botConfig.isActive ? 'bg-green-500' : 'bg-red-500'}`}></span>
                  <span className="text-sm text-muted-foreground">
                    {botConfig.isActive ? t("botActive") : t("botInactive")}
                  </span>
                </div>
              )}
              <Button
                onClick={handleSaveBotConfig}
                disabled={saveBotConfigMutation.isPending}
                data-testid="button-save-bot-config"
              >
                {saveBotConfigMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {t("saveConfiguration")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              {t("adminSettings")}
            </CardTitle>
            <CardDescription>{t("adminSettingsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="adminTelegramId">{t("adminTelegramId")}</Label>
                <Input
                  id="adminTelegramId"
                  value={adminTelegramId}
                  onChange={(e) => setAdminTelegramId(e.target.value)}
                  placeholder="123456789"
                  data-testid="input-admin-telegram-id"
                />
                <p className="text-xs text-muted-foreground">{t("adminTelegramIdHint")}</p>
              </div>

              <div className="flex items-center justify-between space-x-4 p-4 rounded-lg border">
                <div className="space-y-0.5">
                  <Label className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    {t("notificationsEnabled")}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t("notificationsEnabledHint")}</p>
                </div>
                <Switch
                  checked={notificationsEnabled}
                  onCheckedChange={setNotificationsEnabled}
                  data-testid="switch-notifications-enabled"
                />
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-lg border">
              <Label className="flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                {isRTL ? "مشرفين إضافيين" : "Additional Admins"}
              </Label>
              <p className="text-xs text-muted-foreground">
                {isRTL ? "أضف معرفات تليجرام لمشرفين آخرين لاستقبال الإشعارات والتحكم بالبوت" : "Add Telegram IDs for other admins to receive notifications and control the bot"}
              </p>
              <div className="flex gap-2">
                <Input
                  value={newAdminId}
                  onChange={(e) => setNewAdminId(e.target.value)}
                  placeholder={isRTL ? "أدخل معرف تليجرام" : "Enter Telegram ID"}
                  data-testid="input-new-admin-id"
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    if (newAdminId.trim() && !additionalAdminIds.includes(newAdminId.trim())) {
                      setAdditionalAdminIds([...additionalAdminIds, newAdminId.trim()]);
                      setNewAdminId("");
                    }
                  }}
                  data-testid="button-add-admin"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {additionalAdminIds.length > 0 && (
                <div className="space-y-2">
                  {additionalAdminIds.map((id, index) => (
                    <div key={index} className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                      <span className="text-sm font-mono" data-testid={`text-admin-id-${index}`}>{id}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setAdditionalAdminIds(additionalAdminIds.filter((_, i) => i !== index))}
                        data-testid={`button-remove-admin-${index}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-4">
              <Button
                onClick={handleSaveBotConfig}
                disabled={saveBotConfigMutation.isPending}
                data-testid="button-save-admin-settings"
              >
                {saveBotConfigMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {t("saveSettings")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              {isRTL ? "جدول عمل البوت" : "Bot Schedule"}
            </CardTitle>
            <CardDescription>
              {isRTL ? "تحديد أيام وساعات عمل البوت. المشرف يمكنه الوصول في أي وقت." : "Set specific days and hours when the bot is available. Admin can access anytime."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-sm font-mono flex items-center gap-2">
              <span>🕐</span>
              <span>{isRTL ? "التوقيت العالمي الحالي:" : "Current UTC Time:"}</span>
              <span className="font-bold">{currentUtcTime}</span>
            </div>

            {countdown && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-sm font-mono flex items-center gap-2">
                <span>⏳</span>
                <span>{isRTL ? "الوقت المتبقي حتى التفعيل القادم:" : "Time remaining until next activation:"}</span>
                <span className="font-bold">{countdown} (UTC)</span>
              </div>
            )}

            <div className="flex items-center justify-between p-4 rounded-lg border">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  {isRTL ? "تفعيل الجدول الزمني" : "Enable Schedule"}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isRTL ? "عند التعطيل، يعمل البوت 24/7" : "When disabled, bot works 24/7"}
                </p>
              </div>
              <Switch
                checked={scheduleEnabled}
                onCheckedChange={setScheduleEnabled}
                data-testid="switch-schedule-enabled"
              />
            </div>

            {scheduleEnabled && (
              <div className="space-y-4 p-4 rounded-lg border">
                <div className="space-y-3">
                  <Label>{isRTL ? "أيام العمل" : "Working Days"}</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { value: "sunday", labelEn: "Sunday", labelAr: "الأحد" },
                      { value: "monday", labelEn: "Monday", labelAr: "الإثنين" },
                      { value: "tuesday", labelEn: "Tuesday", labelAr: "الثلاثاء" },
                      { value: "wednesday", labelEn: "Wednesday", labelAr: "الأربعاء" },
                      { value: "thursday", labelEn: "Thursday", labelAr: "الخميس" },
                      { value: "friday", labelEn: "Friday", labelAr: "الجمعة" },
                      { value: "saturday", labelEn: "Saturday", labelAr: "السبت" },
                    ].map((day) => (
                      <div key={day.value} className="flex items-center gap-2">
                        <Checkbox
                          id={`day-${day.value}`}
                          checked={scheduleDays.includes(day.value)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setScheduleDays([...scheduleDays, day.value]);
                            } else {
                              setScheduleDays(scheduleDays.filter(d => d !== day.value));
                            }
                          }}
                          data-testid={`checkbox-day-${day.value}`}
                        />
                        <Label htmlFor={`day-${day.value}`} className="text-sm cursor-pointer">
                          {isRTL ? day.labelAr : day.labelEn}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{isRTL ? "وقت البدء" : "Start Time"}</Label>
                    <div className="flex items-center gap-1">
                      <Select value={startHour} onValueChange={setStartHour}>
                        <SelectTrigger className="w-[70px]" data-testid="select-start-hour">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                            <SelectItem key={h} value={String(h)}>{h}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span className="text-lg font-bold">:</span>
                      <Select value={startMinute} onValueChange={setStartMinute}>
                        <SelectTrigger className="w-[70px]" data-testid="select-start-minute">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["00", "15", "30", "45"].map((m) => (
                            <SelectItem key={m} value={m}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={startPeriod} onValueChange={setStartPeriod}>
                        <SelectTrigger className="w-[80px]" data-testid="select-start-period">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AM">AM</SelectItem>
                          <SelectItem value="PM">PM</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>{isRTL ? "وقت الانتهاء" : "End Time"}</Label>
                    <div className="flex items-center gap-1">
                      <Select value={endHour} onValueChange={setEndHour}>
                        <SelectTrigger className="w-[70px]" data-testid="select-end-hour">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                            <SelectItem key={h} value={String(h)}>{h}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span className="text-lg font-bold">:</span>
                      <Select value={endMinute} onValueChange={setEndMinute}>
                        <SelectTrigger className="w-[70px]" data-testid="select-end-minute">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["00", "15", "30", "45"].map((m) => (
                            <SelectItem key={m} value={m}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={endPeriod} onValueChange={setEndPeriod}>
                        <SelectTrigger className="w-[80px]" data-testid="select-end-period">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AM">AM</SelectItem>
                          <SelectItem value="PM">PM</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="scheduleTimezone">{isRTL ? "المنطقة الزمنية" : "Timezone"}</Label>
                  <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-sm" data-testid="select-schedule-timezone">
                    {isRTL ? "التوقيت العالمي المنسق (UTC)" : "UTC (Coordinated Universal Time)"}
                  </div>
                </div>

                {scheduleDays.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                    <span className="font-medium">{isRTL ? "ملخص:" : "Summary:"}</span>{" "}
                    {isRTL ? "البوت نشط أيام" : "Bot active on"}{" "}
                    {scheduleDays.map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(", ")}{" "}
                    {isRTL ? "من" : "from"} {scheduleStartTime} {isRTL ? "إلى" : "to"} {scheduleEndTime}{" "}
                    ({isRTL ? "UTC" : "UTC"})
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button
                onClick={handleSaveBotConfig}
                disabled={saveBotConfigMutation.isPending}
                data-testid="button-save-schedule"
              >
                {saveBotConfigMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {isRTL ? "حفظ الجدول" : "Save Schedule"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              {t("withdrawalLimits")}
            </CardTitle>
            <CardDescription>{t("withdrawalLimitsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="p-4 rounded-lg border space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="outline">USD</Badge>
                <span className="text-sm font-medium">United States Dollar</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="minAmountUsd">{t("minAmountUsd")}</Label>
                  <Input
                    id="minAmountUsd"
                    type="number"
                    value={minAmountUsd}
                    onChange={(e) => setMinAmountUsd(e.target.value)}
                    placeholder="20"
                    data-testid="input-min-amount-usd"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxAmountUsd">{t("maxAmountUsd")}</Label>
                  <Input
                    id="maxAmountUsd"
                    type="number"
                    value={maxAmountUsd}
                    onChange={(e) => setMaxAmountUsd(e.target.value)}
                    placeholder="1000"
                    data-testid="input-max-amount-usd"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="outline">EGP</Badge>
                <span className="text-sm font-medium">Egyptian Pound</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="minAmountEgp">{t("minAmountEgp")}</Label>
                  <Input
                    id="minAmountEgp"
                    type="number"
                    value={minAmountEgp}
                    onChange={(e) => setMinAmountEgp(e.target.value)}
                    placeholder="1000"
                    data-testid="input-min-amount-egp"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxAmountEgp">{t("maxAmountEgp")}</Label>
                  <Input
                    id="maxAmountEgp"
                    type="number"
                    value={maxAmountEgp}
                    onChange={(e) => setMaxAmountEgp(e.target.value)}
                    placeholder="10000"
                    data-testid="input-max-amount-egp"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                onClick={handleSaveBotConfig}
                disabled={saveBotConfigMutation.isPending}
                data-testid="button-save-withdrawal-limits"
              >
                {saveBotConfigMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {t("saveSettings")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  {t("paymentMethods")}
                </CardTitle>
                <CardDescription>{t("paymentMethodsDescription")}</CardDescription>
              </div>
              <Button onClick={() => setIsAddingPaymentMethod(true)} data-testid="button-add-payment-method">
                <Plus className="h-4 w-4 mr-2" />
                {t("addPaymentMethod")}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {paymentMethods && paymentMethods.length > 0 ? (
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("description")}</TableHead>
                    <TableHead>{t("paymentMethodCurrency")}</TableHead>
                    <TableHead>{t("active")}</TableHead>
                    <TableHead>{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentMethods.map((method) => (
                    <TableRow key={method.id} data-testid={`row-payment-method-${method.id}`}>
                      <TableCell className="font-medium">{method.name}</TableCell>
                      <TableCell className="text-muted-foreground">{method.description || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{method.currency || "EGP"}</Badge>
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={method.isActive ?? true}
                          onCheckedChange={(checked) => 
                            togglePaymentMethodMutation.mutate({ id: method.id, isActive: checked })
                          }
                          data-testid={`switch-payment-method-${method.id}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="destructive"
                          size="icon"
                          onClick={() => deletePaymentMethodMutation.mutate(method.id)}
                          disabled={deletePaymentMethodMutation.isPending}
                          data-testid={`button-delete-payment-method-${method.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                {t("noPaymentMethods")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("botWorkflow")}</CardTitle>
            <CardDescription>{t("botWorkflowDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">1</div>
                <div>
                  <p className="font-medium">{t("workflowStep1Title")}</p>
                  <p className="text-sm text-muted-foreground">{t("workflowStep1Desc")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">2</div>
                <div>
                  <p className="font-medium">{t("workflowStep2Title")}</p>
                  <p className="text-sm text-muted-foreground">{t("workflowStep2Desc")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">3</div>
                <div>
                  <p className="font-medium">{t("workflowStep3Title")}</p>
                  <p className="text-sm text-muted-foreground">{t("workflowStep3Desc")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">4</div>
                <div>
                  <p className="font-medium">{t("workflowStep4Title")}</p>
                  <p className="text-sm text-muted-foreground">{t("workflowStep4Desc")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">5</div>
                <div>
                  <p className="font-medium">{t("workflowStep5Title")}</p>
                  <p className="text-sm text-muted-foreground">{t("workflowStep5Desc")}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Dialog open={isAddingPaymentMethod} onOpenChange={setIsAddingPaymentMethod}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("addPaymentMethod")}</DialogTitle>
              <DialogDescription>{t("paymentMethodsDescription")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="paymentMethodName">{t("name")} *</Label>
                <Input
                  id="paymentMethodName"
                  value={newPaymentMethodName}
                  onChange={(e) => setNewPaymentMethodName(e.target.value)}
                  placeholder={t("paymentMethodNamePlaceholder")}
                  data-testid="input-payment-method-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="paymentMethodDescription">{t("description")}</Label>
                <Input
                  id="paymentMethodDescription"
                  value={newPaymentMethodDescription}
                  onChange={(e) => setNewPaymentMethodDescription(e.target.value)}
                  placeholder={t("paymentMethodDescPlaceholder")}
                  data-testid="input-payment-method-description"
                />
              </div>
              <div className="space-y-2">
                <Label>{t("paymentMethodCurrency")} *</Label>
                <Select value={newPaymentMethodCurrency} onValueChange={setNewPaymentMethodCurrency}>
                  <SelectTrigger data-testid="select-payment-method-currency">
                    <SelectValue placeholder={t("selectCurrency")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EGP">EGP - Egyptian Pound</SelectItem>
                    <SelectItem value="USD">USD - US Dollar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddingPaymentMethod(false)}>
                {t("cancel")}
              </Button>
              <Button 
                onClick={handleAddPaymentMethod}
                disabled={createPaymentMethodMutation.isPending}
                data-testid="button-confirm-add-payment-method"
              >
                {createPaymentMethodMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                {t("add")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>
    </MainLayout>
  );
}
