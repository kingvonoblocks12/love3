import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Redirect } from "wouter";
import {
  Clock,
  Calendar,
  CalendarDays,
  CalendarRange,
  RotateCcw,
  Check,
  X,
  Lock,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { AppSidebar } from "@/components/AppSidebar";
import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

interface TimeSetting {
  id: string;
  counterType: string;
  resetHour: number;
  resetMinute: number;
  isEnabled: boolean;
  lastResetAt: string | null;
  updatedAt: string;
}

const counterConfig = [
  { type: "yesterday", icon: Clock, colorClass: "text-blue-500" },
  { type: "week", icon: CalendarDays, colorClass: "text-green-500" },
  { type: "month", icon: CalendarRange, colorClass: "text-orange-500" },
  { type: "year", icon: Calendar, colorClass: "text-purple-500" },
];

function CounterSettingCard({
  setting,
  counterType,
  icon: Icon,
  colorClass,
}: {
  setting: TimeSetting | undefined;
  counterType: string;
  icon: typeof Clock;
  colorClass: string;
}) {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const isRtl = language === "ar";

  const labelMap: Record<string, string> = {
    yesterday: t("yesterdaySms"),
    week: t("weekSms"),
    month: t("monthSms"),
    year: t("yearSms"),
  };

  const [hour, setHour] = useState(setting?.resetHour ?? 0);
  const [minute, setMinute] = useState(setting?.resetMinute ?? 0);
  const [enabled, setEnabled] = useState(setting?.isEnabled ?? false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (setting && !editing) {
      setHour(setting.resetHour);
      setMinute(setting.resetMinute);
      setEnabled(setting.isEnabled);
    }
  }, [setting?.resetHour, setting?.resetMinute, setting?.isEnabled]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PUT", `/api/admin/time-settings/${counterType}`, {
        resetHour: hour,
        resetMinute: minute,
        isEnabled: enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/time-settings"] });
      setEditing(false);
      toast({ title: t("timeSettingSaved") });
    },
  });

  const resetNowMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/admin/time-settings/${counterType}/reset-now`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/time-settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: t("counterResetSuccess") });
    },
  });

  const formattedTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-md bg-muted ${colorClass}`}>
            <Icon className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">{labelMap[counterType]}</CardTitle>
        </div>
        <Badge
          variant={enabled ? "default" : "secondary"}
          data-testid={`badge-status-${counterType}`}
        >
          {enabled ? (
            <span className="flex items-center gap-1">
              <Check className="h-3 w-3" />
              {t("resetEnabled")}
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <X className="h-3 w-3" />
              {t("resetDisabled")}
            </span>
          )}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t("autoResetDescription")}
        </p>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{t("resetTime")}:</span>
            {editing ? (
              <div className="flex items-center gap-1">
                <select
                  value={hour}
                  onChange={(e) => setHour(parseInt(e.target.value))}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  data-testid={`select-hour-${counterType}`}
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>
                      {String(i).padStart(2, "0")}
                    </option>
                  ))}
                </select>
                <span className="text-lg font-bold">:</span>
                <select
                  value={minute}
                  onChange={(e) => setMinute(parseInt(e.target.value))}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  data-testid={`select-minute-${counterType}`}
                >
                  {Array.from({ length: 60 }, (_, i) => (
                    <option key={i} value={i}>
                      {String(i).padStart(2, "0")}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-muted-foreground">(UTC+02:00)</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-bold">{formattedTime}</span>
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">(UTC+02:00)</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm">
              {enabled ? t("enableReset") : t("disableReset")}
            </span>
            <Switch
              checked={enabled}
              onCheckedChange={(val) => {
                setEnabled(val);
                setEditing(true);
              }}
              data-testid={`switch-enable-${counterType}`}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{t("lastResetAt")}:</span>
          <span>
            {setting?.lastResetAt
              ? formatDateTime(setting.lastResetAt)
              : t("neverReset")}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!editing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditing(true)}
              data-testid={`button-edit-${counterType}`}
            >
              <Clock className="h-4 w-4" />
              {isRtl ? "تعديل الوقت" : "Edit Time"}
            </Button>
          )}
          {editing && (
            <>
              <Button
                size="sm"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                data-testid={`button-save-${counterType}`}
              >
                <Check className="h-4 w-4" />
                {isRtl ? "حفظ" : "Save"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setHour(setting?.resetHour ?? 0);
                  setMinute(setting?.resetMinute ?? 0);
                  setEnabled(setting?.isEnabled ?? false);
                  setEditing(false);
                }}
                data-testid={`button-cancel-${counterType}`}
              >
                <X className="h-4 w-4" />
                {isRtl ? "إلغاء" : "Cancel"}
              </Button>
            </>
          )}
          <Button
            variant="destructive"
            size="sm"
            onClick={() => resetNowMutation.mutate()}
            disabled={resetNowMutation.isPending}
            data-testid={`button-reset-now-${counterType}`}
          >
            <RotateCcw className="h-4 w-4" />
            {t("resetNow")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TimeSettingPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const { t, language } = useLanguage();
  const isRtl = language === "ar";

  const { data: settings, isLoading } = useQuery<TimeSetting[]>({
    queryKey: ["/api/admin/time-settings"],
  });

  if (!isAuthenticated || !isAdmin) {
    return <Redirect to="/login" />;
  }

  const settingsMap = new Map<string, TimeSetting>();
  if (settings) {
    for (const s of settings) {
      settingsMap.set(s.counterType, s);
    }
  }

  return (
    <SidebarProvider>
      <div className={`flex h-screen w-full ${isRtl ? "flex-row-reverse" : ""}`}>
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className={`flex items-center justify-between gap-2 p-2 border-b ${isRtl ? "flex-row-reverse" : ""}`}>
            <div className={`flex items-center gap-2 ${isRtl ? "flex-row-reverse" : ""}`}>
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <h1 className="text-lg font-semibold">{t("timeSettings")}</h1>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-4 md:p-6" dir={isRtl ? "rtl" : "ltr"}>
            {isLoading ? (
              <div className="flex items-center justify-center h-40">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-4">
                {counterConfig.map(({ type, icon, colorClass }) => (
                  <CounterSettingCard
                    key={type}
                    setting={settingsMap.get(type)}
                    counterType={type}
                    icon={icon}
                    colorClass={colorClass}
                  />
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
