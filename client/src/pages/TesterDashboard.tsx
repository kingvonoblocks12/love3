import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { motion } from "framer-motion";
import {
  BarChart3, TrendingUp, MessageSquare, Calendar,
  CalendarDays, CalendarRange, Zap, BarChart2, Activity,
  ArrowUpRight,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area,
} from "recharts";
import { cn } from "@/lib/utils";

interface TesterStats {
  todayCount: number;
  yesterdayCount: number;
  weekCount: number;
  monthCount: number;
  yearCount: number;
  totalCount: number;
  last7Days: { day: string; count: number }[];
}

interface RecentSms {
  id: string;
  time: string | null;
  rangeName: string;
  cli: string;
  sms: string;
}

const statCards = [
  {
    key: "todayCount", title: "Today SMS", icon: Zap,
    gradient: "bg-gradient-to-br from-blue-600 to-blue-400",
    border: "border-blue-200/60 dark:border-blue-800/40",
    glow: "rgba(59,130,246,0.28)",
    text: "text-blue-500",
  },
  {
    key: "yesterdayCount", title: "Yesterday", icon: Calendar,
    gradient: "bg-gradient-to-br from-amber-600 to-amber-400",
    border: "border-amber-200/60 dark:border-amber-800/40",
    glow: "rgba(245,158,11,0.25)",
    text: "text-amber-500",
  },
  {
    key: "weekCount", title: "This Week", icon: CalendarDays,
    gradient: "bg-gradient-to-br from-emerald-600 to-emerald-400",
    border: "border-emerald-200/60 dark:border-emerald-800/40",
    glow: "rgba(16,185,129,0.25)",
    text: "text-emerald-500",
  },
  {
    key: "monthCount", title: "This Month", icon: CalendarRange,
    gradient: "bg-gradient-to-br from-violet-600 to-violet-400",
    border: "border-violet-200/60 dark:border-violet-800/40",
    glow: "rgba(139,92,246,0.25)",
    text: "text-violet-500",
  },
  {
    key: "yearCount", title: "This Year", icon: BarChart2,
    gradient: "bg-gradient-to-br from-rose-600 to-rose-400",
    border: "border-rose-200/60 dark:border-rose-800/40",
    glow: "rgba(244,63,94,0.25)",
    text: "text-rose-500",
  },
  {
    key: "totalCount", title: "Total SMS", icon: Activity,
    gradient: "bg-gradient-to-br from-cyan-600 to-cyan-400",
    border: "border-cyan-200/60 dark:border-cyan-800/40",
    glow: "rgba(6,182,212,0.25)",
    text: "text-cyan-500",
  },
];

export default function TesterDashboard() {
  const { t, language } = useLanguage();

  const { data: stats, isLoading } = useQuery<TesterStats>({
    queryKey: ["/api/tester-dashboard-stats"],
  });

  const { data: recentSms = [], isLoading: smsLoading } = useQuery<RecentSms[]>({
    queryKey: ["/api/tester-recent-sms"],
    refetchInterval: 5000,
  });

  const totalSms = stats?.totalCount ?? 0;

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight">Tester Dashboard</h1>
                <p className="text-xs text-muted-foreground">SMS test statistics &amp; real-time activity</p>
              </div>
            </div>
            {totalSms > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
              >
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                  <span className="text-sm font-bold text-primary">{totalSms.toLocaleString()} Total</span>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* Stat Cards — 6 cards in 2×3 grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {statCards.map((card, idx) => {
            const val = isLoading ? null : ((stats as any)?.[card.key] ?? 0) as number;
            return (
              <motion.div
                key={card.key}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: idx * 0.06, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              >
                <div
                  className={cn(
                    "relative overflow-hidden rounded-2xl border p-4 group cursor-default transition-all duration-300 hover:-translate-y-0.5",
                    card.border,
                  )}
                  data-testid={`card-stat-${card.title.toLowerCase().replace(/\s+/g, "-")}`}
                  style={{ boxShadow: `0 4px 20px -4px ${card.glow}` }}
                >
                  {/* Gradient overlay */}
                  <div className={cn("absolute inset-0 opacity-[0.07]", card.gradient)} />
                  {/* Glow orb */}
                  <div className={cn("absolute -top-5 -right-5 w-24 h-24 rounded-full blur-2xl opacity-15", card.gradient)} />

                  <div className="relative">
                    <div className={cn("inline-flex p-2 rounded-xl mb-3", card.gradient, "opacity-90")}>
                      <card.icon className="h-4 w-4 text-white" />
                    </div>
                    <p className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">{card.title}</p>
                    {val === null ? (
                      <Skeleton className="h-7 w-16 rounded-lg" />
                    ) : (
                      <p className={cn("text-2xl font-black leading-none", card.text)}>
                        {val.toLocaleString()}
                      </p>
                    )}
                    {val !== null && val > 0 && (
                      <div className="flex items-center gap-0.5 mt-1.5">
                        <ArrowUpRight className="h-3 w-3 text-emerald-500" />
                        <span className="text-[0.6rem] text-emerald-500 font-semibold">Active</span>
                      </div>
                    )}
                  </div>
                  <div className={cn("absolute inset-x-0 bottom-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-500", card.gradient)} />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Chart + Recent SMS */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Area Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.38, duration: 0.45 }} className="lg:col-span-2"
          >
            <Card className="border-border/50 h-full overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.08)" }}
              data-testid="card-chart-last-7-days">
              <CardHeader className="pb-3 border-b border-border/30">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20">
                    <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold">SMS Activity — Last 7 Days</CardTitle>
                    <p className="text-xs text-muted-foreground">Daily message volume</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-5">
                <div className="h-[220px]">
                  {isLoading ? (
                    <Skeleton className="h-full w-full rounded-xl" />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats?.last7Days || []} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="testerAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.4)" vertical={false} />
                        <XAxis dataKey="day" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10, fontWeight: 500 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))",
                            borderRadius: "12px", fontSize: "12px", boxShadow: "var(--shadow-lg)",
                          }}
                          labelStyle={{ fontWeight: 700 }}
                        />
                        <Area
                          type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2.5}
                          fill="url(#testerAreaGrad)"
                          dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 2, stroke: "hsl(var(--card))" }}
                          activeDot={{ r: 6, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
                          name="SMS Count"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Recent SMS Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.44, duration: 0.45 }} className="lg:col-span-3"
          >
            <Card className="border-border/50 h-full overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.08)" }}
              data-testid="card-recent-sms-test">
              <CardHeader className="pb-3 border-b border-border/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-xl bg-amber-500/10">
                      <MessageSquare className="h-3.5 w-3.5 text-amber-500" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold">Recent Test SMS</CardTitle>
                      <p className="text-xs text-muted-foreground">Latest incoming messages</p>
                    </div>
                  </div>
                  {recentSms.length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b border-border/40">
                        <TableHead className="text-xs font-semibold text-muted-foreground py-2.5" data-testid="th-date">Date & Time</TableHead>
                        <TableHead className="text-xs font-semibold text-muted-foreground py-2.5" data-testid="th-range">Range</TableHead>
                        <TableHead className="text-xs font-semibold text-muted-foreground py-2.5" data-testid="th-cli">CLI</TableHead>
                        <TableHead className="text-xs font-semibold text-muted-foreground py-2.5" data-testid="th-sms">Message</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {smsLoading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                          <TableRow key={i} className="border-b border-border/20">
                            {Array.from({ length: 4 }).map((_, j) => (
                              <TableCell key={j}><Skeleton className="h-4 w-20 rounded" /></TableCell>
                            ))}
                          </TableRow>
                        ))
                      ) : recentSms.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-14 text-muted-foreground text-sm">
                            <MessageSquare className="h-9 w-9 mx-auto mb-3 opacity-15" />
                            <p className="font-medium">No test messages yet</p>
                            <p className="text-xs mt-1 opacity-60">Messages will appear here in real-time</p>
                          </TableCell>
                        </TableRow>
                      ) : (
                        recentSms.map((sms, idx) => (
                          <motion.tr
                            key={sms.id}
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.03 }}
                            data-testid={`row-sms-${sms.id}`}
                            className="border-b border-border/20 hover:bg-muted/40 transition-colors"
                          >
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground font-mono py-3">
                              {formatDateTime(sms.time, language)}
                            </TableCell>
                            <TableCell className="py-3">
                              <span className="px-2 py-1 rounded-lg bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wide">
                                {sms.rangeName || "—"}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs font-mono font-semibold text-foreground py-3">{sms.cli || "—"}</TableCell>
                            <TableCell className="py-3">
                              <span className="text-xs text-muted-foreground font-mono max-w-[180px] block truncate" title={sms.sms}>
                                {sms.sms}
                              </span>
                            </TableCell>
                          </motion.tr>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </MainLayout>
  );
}
