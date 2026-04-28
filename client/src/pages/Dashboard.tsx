import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, AreaChart, Area,
} from "recharts";
import {
  Mail, Clock, CalendarDays, DollarSign, TrendingUp,
  ChevronLeft, ChevronRight, MessageSquare, Layers, Users2,
  ArrowUpRight, ArrowDownRight, Webhook, Key, Copy, CheckCircle2, AlertCircle, ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SmsRange, User } from "@shared/schema";

// ── Webhook Status Card ────────────────────────────────────────────────────────
function WebhookCard({ user }: { user: any }) {
  const [copied, setCopied] = useState<"token" | "url" | null>(null);

  const { data: webhookSettings } = useQuery<{ webhookUrl: string | null; token: string | null }>({
    queryKey: ["/api/webhook/settings"],
    enabled: !!user?.id,
  });

  const copyToClipboard = useCallback((text: string, type: "token" | "url") => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const webhookUrl = webhookSettings?.webhookUrl;
  const apiToken = webhookSettings?.token;
  const isConfigured = !!webhookUrl;

  return (
    <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.07)" }}>
      <CardHeader className="pb-3 border-b border-border/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <Webhook className="h-3.5 w-3.5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold">API & Webhook</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Real-time SMS notifications to your server</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide",
              isConfigured
                ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/12 text-amber-600 dark:text-amber-400"
            )}>
              <span className={cn("w-1.5 h-1.5 rounded-full", isConfigured ? "bg-emerald-500 animate-pulse" : "bg-amber-500")} />
              {isConfigured ? "Active" : "Not Configured"}
            </span>
            <a href="/agentdashboard">
              <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs">
                <ExternalLink className="h-3 w-3" />
                Settings
              </Button>
            </a>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {isConfigured ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Webhook className="h-3 w-3" /> Webhook URL
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono text-xs bg-muted/50 border border-border/60 rounded-lg px-3 py-2 truncate">
                  {webhookUrl}
                </code>
                <Button
                  variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0"
                  onClick={() => copyToClipboard(webhookUrl, "url")}
                >
                  {copied === "url" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Key className="h-3 w-3" /> API Token
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono text-xs bg-muted/50 border border-border/60 rounded-lg px-3 py-2 truncate">
                  {apiToken ? apiToken.substring(0, 12) + "••••••••••" : "Not generated"}
                </code>
                {apiToken && (
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0"
                    onClick={() => copyToClipboard(apiToken, "token")}
                  >
                    {copied === "token" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 py-2">
            <div className="p-2.5 rounded-xl bg-amber-500/10 shrink-0">
              <AlertCircle className="h-4 w-4 text-amber-500" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">Webhook not configured</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Set up your API URL to receive real-time SMS notifications on your server.
              </p>
            </div>
            <a href="/agentdashboard">
              <Button size="sm" className="shrink-0 gap-1.5">
                <Webhook className="h-3.5 w-3.5" />
                Configure Now
              </Button>
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import { StatCard } from "@/components/StatCard";

export default function DashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isClient = user?.role === "client";
  const isAgent = user?.role === "agent";

  const [rangesPage, setRangesPage] = useState(0);
  const [clientsPage, setClientsPage] = useState(0);
  const rangesPerPage = 5;
  const clientsPerPage = 5;

  const { data: stats, isLoading: statsLoading } = useQuery<{
    today: number; yesterday: number; week: number; month: number; year: number;
  }>({ queryKey: ["/api/stats"] });

  const { data: chartData, isLoading: chartLoading } = useQuery<{ day: string; count: number }[]>({
    queryKey: ["/api/chart-data"],
  });

  const { data: dashStats } = useQuery<{
    newAccounts: number; newRanges: number; estimatedProfit: number;
    exchangeRate: number; estimatedProfitEgp: number;
  }>({ queryKey: ["/api/dashboard-stats"], enabled: isAdmin });

  const { data: adminStats, isLoading: adminStatsLoading } = useQuery<{
    smsToday: number; yesterdaySms: number; smsThisWeek: number;
    paymentThisMonth: number; paymentThisMonthEgp: number; exchangeRate: number;
    weeklyReports: { weekLabel: string; smsCount: number; payment: number; paymentEgp: number }[];
  }>({ queryKey: ["/api/admin-dashboard-stats"], enabled: isAdmin, refetchInterval: 15000, placeholderData: (prev) => prev });

  const { data: adminSmsRanges = [] } = useQuery<SmsRange[]>({
    queryKey: [`/api/admin/sms-ranges?adminId=${user?.id}`],
    enabled: isAdmin && !!user?.id,
  });

  const { data: agentNumbers = [] } = useQuery<any[]>({
    queryKey: ["/api/agent/sms-numbers"],
    enabled: isAgent && !!user?.id,
  });

  const smsRanges: SmsRange[] = isAdmin ? adminSmsRanges : [];
  const agentRangeNames: string[] = isAgent
    ? Array.from(new Set((agentNumbers as any[]).map((n: any) => n.rangeName).filter(Boolean)))
    : [];

  const { data: users = [] } = useQuery<User[]>({
    queryKey: [`/api/admin/all-users?adminId=${user?.id}`],
    enabled: isAdmin && !!user?.id,
  });

  const { data: recentlyActiveUsersRaw = [] } = useQuery<User[]>({
    queryKey: [`/api/admin/recently-active-users?adminId=${user?.id}&limit=20`],
    enabled: isAdmin && !!user?.id,
    refetchInterval: 30000,
  });

  const { data: agentClientsRaw = [] } = useQuery<any[]>({
    queryKey: ["/api/clients"],
    enabled: isAgent && !!user?.id,
    refetchInterval: 60000,
  });

  const recentlyActiveUsers: any[] = isAdmin
    ? (Array.isArray(recentlyActiveUsersRaw) ? recentlyActiveUsersRaw : [])
    : (Array.isArray(agentClientsRaw) ? agentClientsRaw : []);

  const todaySms = isAdmin ? (adminStats?.smsToday ?? stats?.today ?? 0) : (stats?.today ?? 0);
  const yesterdaySms = isAdmin ? (adminStats?.yesterdaySms ?? stats?.yesterday ?? 0) : (stats?.yesterday ?? 0);
  const weekSms = isAdmin ? (adminStats?.smsThisWeek ?? stats?.week ?? 0) : (stats?.week ?? 0);
  const monthPayment = isAdmin
    ? `$${(adminStats?.paymentThisMonth ?? 0).toFixed(2)}`
    : `$${((stats as any)?.monthPayment ?? 0).toFixed(2)}`;
  const hideMonthly = false;
  const loading = isAdmin ? adminStatsLoading : statsLoading;

  // Chart data
  const barChartData = (chartData || []).map((item) => ({
    ...item, sms: item.count,
    revenue: Math.round(item.count * 0.015 * 100) / 100,
  }));

  const adminWeeklyChartData =
    isAdmin && (adminStats?.weeklyReports || []).length > 0
      ? (adminStats?.weeklyReports || []).map((w) => ({ day: w.weekLabel, sms: w.smsCount, revenue: w.payment }))
      : barChartData;

  const rangesSource = isAgent ? agentRangeNames : smsRanges;
  const rangesPageData = isAgent
    ? agentRangeNames.slice(rangesPage * rangesPerPage, (rangesPage + 1) * rangesPerPage)
    : smsRanges.slice(rangesPage * rangesPerPage, (rangesPage + 1) * rangesPerPage);
  const rangesTotalPages = Math.max(1, Math.ceil(rangesSource.length / rangesPerPage));
  const clientsPageData = recentlyActiveUsers.slice(clientsPage * clientsPerPage, (clientsPage + 1) * clientsPerPage);
  const clientsTotalPages = Math.max(1, Math.ceil(recentlyActiveUsers.length / clientsPerPage));

  const statCards = [
    {
      title: "Today SMS", value: todaySms, subtitle: "Received today",
      icon: Mail, trend: "up" as const, delay: 0.05,
      gradient: "bg-gradient-to-br from-blue-600 to-blue-400",
      border: "border-blue-200/60 dark:border-blue-800/40",
      glow: "rgba(59,130,246,0.25)",
    },
    {
      title: "Yesterday", value: yesterdaySms, subtitle: "Previous day",
      icon: Clock, trend: "down" as const, delay: 0.10,
      gradient: "bg-gradient-to-br from-rose-600 to-rose-400",
      border: "border-rose-200/60 dark:border-rose-800/40",
      glow: "rgba(244,63,94,0.22)",
    },
    {
      title: "Last 7 Days", value: weekSms, subtitle: "Weekly total",
      icon: CalendarDays, trend: "up" as const, delay: 0.15,
      gradient: "bg-gradient-to-br from-emerald-600 to-emerald-400",
      border: "border-emerald-200/60 dark:border-emerald-800/40",
      glow: "rgba(16,185,129,0.22)",
    },
  ];

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-black text-foreground tracking-tight">SMS Dashboard</h1>
              <p className="text-xs text-muted-foreground">Real-time message statistics & reports</p>
            </div>
          </div>
        </motion.div>

        {/* Stat Cards */}
        <div className={cn("grid gap-4", hideMonthly ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4")}>
          {statCards.map((card) => (
            <StatCard key={card.title} {...card} isLoading={loading} testId={`card-stat-${card.title.toLowerCase().replace(/\s+/g, "-")}`} />
          ))}
          {!hideMonthly && (
            <StatCard
              title="Monthly Revenue" value={monthPayment} subtitle="Last 6 days"
              icon={DollarSign} trend="up" delay={0.20}
              gradient="bg-gradient-to-br from-amber-600 to-amber-400"
              border="border-amber-200/60 dark:border-amber-800/40"
              glow="rgba(245,158,11,0.22)"
              isLoading={loading} testId="card-stat-money"
            />
          )}
        </div>

        {/* Chart Card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.45 }}>
          <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.08)" }}>
            <CardHeader className="pb-0 pt-5 px-6 border-b border-border/30">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20">
                    <TrendingUp className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">SMS Activity — Last 7 Days</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Daily message volume{isAdmin ? " & revenue" : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  {[
                    { label: "Today", value: todaySms, color: "bg-blue-500" },
                    { label: "Yesterday", value: yesterdaySms, color: "bg-rose-500" },
                    { label: "7 Days", value: weekSms, color: "bg-emerald-500" },
                  ].map((item) => (
                    <div key={item.label} className="text-center">
                      <p className="text-lg font-black text-foreground">{item.value.toLocaleString()}</p>
                      <div className="flex items-center gap-1.5 text-[0.65rem] text-muted-foreground mt-0.5">
                        <span className={cn("inline-block w-2 h-2 rounded-sm", item.color)} />
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {chartLoading ? (
                <Skeleton className="h-[280px] w-full rounded-xl" />
              ) : isAdmin ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={adminWeeklyChartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }} barCategoryGap="28%">
                    <defs>
                      <linearGradient id="smsBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={1} />
                        <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0.7} />
                      </linearGradient>
                      <linearGradient id="revBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-4))" stopOpacity={1} />
                        <stop offset="100%" stopColor="hsl(var(--chart-4))" stopOpacity={0.7} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.4)" vertical={false} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontWeight: 500 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--primary) / 0.05)", radius: 8 }}
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px", boxShadow: "var(--shadow-lg)" }}
                      formatter={(value: number, name: string) => {
                        if (name === "SMS Count") return [value.toLocaleString(), name];
                        if (name === "Revenue") return [`$${value.toFixed(2)}`, name];
                        return [value, name];
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "16px", fontWeight: 500 }} />
                    <Bar dataKey="sms" fill="url(#smsBarGrad)" name="SMS Count" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="revenue" fill="url(#revBarGrad)" name="Revenue" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                /* Agent / Client: clean area chart */
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={barChartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                    <defs>
                      <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.4)" vertical={false} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontWeight: 500 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px", boxShadow: "var(--shadow-lg)" }}
                    />
                    <Area type="monotone" dataKey="sms" stroke="hsl(var(--primary))" strokeWidth={2.5}
                      fill="url(#areaGrad)" dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 2, stroke: "hsl(var(--card))" }}
                      activeDot={{ r: 6, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 2 }} name="SMS Count" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Webhook Card — agent only */}
        {isAgent && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.40 }}>
            <WebhookCard user={user} />
          </motion.div>
        )}

        {/* Bottom Tables — admin/agent only */}
        {(isAdmin || isAgent) && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Ranges Table */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
                <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.07)" }}>
                  <CardHeader className="pb-3 border-b border-border/30">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 rounded-lg bg-emerald-500/10">
                        <Layers className="h-3.5 w-3.5 text-emerald-500" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">Billing Groups / Ranges</CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">Available SMS ranges</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-semibold">Range Name</TableHead>
                            {!isAgent && <TableHead className="text-xs font-semibold">Prefix</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(isAgent ? agentRangeNames.length === 0 : smsRanges.length === 0) ? (
                            <TableRow>
                              <TableCell colSpan={isAgent ? 1 : 2} className="text-center py-12 text-muted-foreground text-sm">
                                <Layers className="h-8 w-8 mx-auto mb-2.5 opacity-20" />
                                No data available
                              </TableCell>
                            </TableRow>
                          ) : isAgent ? (
                            (rangesPageData as string[]).map((name, idx) => (
                              <TableRow key={idx} className="hover:bg-muted/40">
                                <TableCell className="font-semibold text-sm">{name}</TableCell>
                              </TableRow>
                            ))
                          ) : (
                            (rangesPageData as SmsRange[]).map((range) => (
                              <TableRow key={range.id} className="hover:bg-muted/40">
                                <TableCell className="font-semibold text-sm">{range.name}</TableCell>
                                <TableCell className="font-mono text-xs text-muted-foreground">{range.prefix || "—"}</TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                    {rangesTotalPages > 1 && (
                      <div className="flex items-center justify-center gap-2 py-3 border-t border-border/30">
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-lg" onClick={() => setRangesPage(p => Math.max(0, p - 1))} disabled={rangesPage === 0}>
                          <ChevronLeft className="h-3 w-3" />
                        </Button>
                        <span className="text-xs text-muted-foreground">{rangesPage + 1} / {rangesTotalPages}</span>
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-lg" onClick={() => setRangesPage(p => Math.min(rangesTotalPages - 1, p + 1))} disabled={rangesPage >= rangesTotalPages - 1}>
                          <ChevronRight className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Recent Clients Table */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.50 }}>
                <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.07)" }}>
                  <CardHeader className="pb-3 border-b border-border/30">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 rounded-lg bg-blue-500/10">
                        <Users2 className="h-3.5 w-3.5 text-blue-500" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">{isAgent ? "My Clients" : "Recent Clients"}</CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">{isAgent ? "Clients assigned to you" : "Recently active users"}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-semibold">Username</TableHead>
                            <TableHead className="text-xs font-semibold">{isAgent ? "Company" : "Role"}</TableHead>
                            <TableHead className="text-xs font-semibold">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {recentlyActiveUsers.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={3} className="text-center py-12 text-muted-foreground text-sm">
                                <Users2 className="h-8 w-8 mx-auto mb-2.5 opacity-20" />
                                No data available
                              </TableCell>
                            </TableRow>
                          ) : (
                            clientsPageData.map((item: any) => {
                              const isActive = isAgent
                                ? (item.status === "active" || item.status == null)
                                : (item.isActive !== false);
                              const roleOrCompany = isAgent
                                ? (item.company || item.name || "—")
                                : (item.role || "—");
                              return (
                                <TableRow key={item.id} className="hover:bg-muted/40">
                                  <TableCell className="font-semibold text-sm">
                                    {item.username || `${item.firstName || ""} ${item.secondName || ""}`.trim() || "—"}
                                  </TableCell>
                                  <TableCell>
                                    <span className="text-xs capitalize text-muted-foreground font-mono">{roleOrCompany}</span>
                                  </TableCell>
                                  <TableCell>
                                    <span className={cn(
                                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide",
                                      isActive
                                        ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                        : "bg-red-500/12 text-red-500"
                                    )}>
                                      <span className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-emerald-500 animate-pulse" : "bg-red-500")} />
                                      {isActive ? "Active" : "Disabled"}
                                    </span>
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                    {clientsTotalPages > 1 && (
                      <div className="flex items-center justify-center gap-2 py-3 border-t border-border/30">
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-lg" onClick={() => setClientsPage(p => Math.max(0, p - 1))} disabled={clientsPage === 0}>
                          <ChevronLeft className="h-3 w-3" />
                        </Button>
                        <span className="text-xs text-muted-foreground">{clientsPage + 1} / {clientsTotalPages}</span>
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-lg" onClick={() => setClientsPage(p => Math.min(clientsTotalPages - 1, p + 1))} disabled={clientsPage >= clientsTotalPages - 1}>
                          <ChevronRight className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
