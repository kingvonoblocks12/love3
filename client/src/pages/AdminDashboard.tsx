import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import {
  MessageSquare,
  Calendar as CalendarIcon,
  Search,
  Clock,
  CalendarDays,
  CalendarRange,
  Shield,
  X,
  Filter,
  BarChart3,
} from "lucide-react";
import type { Message } from "@shared/schema";
import { cn } from "@/lib/utils";

export default function AdminDashboard() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const [searchCllr, setSearchCllr] = useState("");
  const [searchNumber, setSearchNumber] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();

  const { data: stats, isLoading: statsLoading } = useQuery<{
    today: number;
    week: number;
    month: number;
    smsNumbers: number;
  }>({ queryKey: ["/api/stats"] });

  const { data: messages, isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ["/api/messages"],
  });

  const filteredMessages = messages?.filter((msg) => {
    let matches = true;
    if (searchCllr) matches = matches && msg.cllr.toLowerCase().includes(searchCllr.toLowerCase());
    if (searchNumber) matches = matches && msg.number.includes(searchNumber);
    if (dateFrom) matches = matches && new Date(msg.time!) >= dateFrom;
    if (dateTo) matches = matches && new Date(msg.time!) <= dateTo;
    return matches;
  });

  const clearFilters = () => {
    setSearchCllr("");
    setSearchNumber("");
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const hasFilters = searchCllr || searchNumber || dateFrom || dateTo;

  const statsCards = [
    {
      title: t("todaySms"),
      value: stats?.today ?? 0,
      icon: Clock,
      color: "from-blue-600 to-blue-400",
      bg: "bg-blue-500/10",
      text: "text-blue-500",
      delay: 0,
    },
    {
      title: t("weekSms"),
      value: stats?.week ?? 0,
      icon: CalendarDays,
      color: "from-emerald-600 to-emerald-400",
      bg: "bg-emerald-500/10",
      text: "text-emerald-500",
      delay: 0.08,
    },
    {
      title: t("monthSms"),
      value: stats?.month ?? 0,
      icon: CalendarRange,
      color: "from-violet-600 to-violet-400",
      bg: "bg-violet-500/10",
      text: "text-violet-500",
      delay: 0.16,
    },
  ];

  if (user?.role !== "admin" && user?.role !== "tester") {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-muted flex items-center justify-center">
              <Shield className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground font-medium">Admin access required</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-5">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl"
              style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t("dashboard")}</h1>
              <p className="text-xs text-muted-foreground">Admin Panel Overview</p>
            </div>
          </div>
        </motion.div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {statsCards.map((stat) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: stat.delay }}
            >
              <div className="relative overflow-hidden rounded-xl border border-border/40 bg-card p-5 group hover:border-primary/25 transition-all duration-300"
                style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[0.68rem] font-bold uppercase tracking-widest text-muted-foreground mb-2">{stat.title}</p>
                    {statsLoading ? (
                      <Skeleton className="h-9 w-24" />
                    ) : (
                      <p className={cn("text-3xl font-bold", stat.text)}>
                        {stat.value.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className={cn("p-3 rounded-xl", stat.bg)}>
                    <stat.icon className={cn("h-6 w-6", stat.text)} />
                  </div>
                </div>
                <div className={cn("absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-opacity", stat.color)} />
              </div>
            </motion.div>
          ))}
        </div>

        {/* Messages Table */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}>
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/30">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <MessageSquare className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-semibold">{t("messages")}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {filteredMessages?.length ?? 0} total messages
                    </p>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border/30">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className={cn("absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground", isRTL ? "right-3" : "left-3")} />
                  <Input
                    placeholder={t("searchByCllr")}
                    value={searchCllr}
                    onChange={(e) => setSearchCllr(e.target.value)}
                    className={cn("h-9 text-sm rounded-lg", isRTL ? "pr-9" : "pl-9")}
                    data-testid="input-admin-search-cllr"
                  />
                </div>
                <div className="relative flex-1 min-w-[160px]">
                  <Search className={cn("absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground", isRTL ? "right-3" : "left-3")} />
                  <Input
                    placeholder={t("searchByNumber")}
                    value={searchNumber}
                    onChange={(e) => setSearchNumber(e.target.value)}
                    className={cn("h-9 text-sm rounded-lg", isRTL ? "pr-9" : "pl-9")}
                    data-testid="input-admin-search-number"
                  />
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 h-9 rounded-lg" data-testid="button-admin-date-from">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {dateFrom ? format(dateFrom, "PP") : t("from")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                    <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus />
                  </PopoverContent>
                </Popover>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 h-9 rounded-lg" data-testid="button-admin-date-to">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {dateTo ? format(dateTo, "PP") : t("to")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                    <Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus />
                  </PopoverContent>
                </Popover>
                {hasFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1.5 h-9 rounded-lg text-muted-foreground hover:text-destructive" data-testid="button-admin-clear-filters">
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("time")}</TableHead>
                      <TableHead>{t("country")}</TableHead>
                      <TableHead>{t("number")}</TableHead>
                      <TableHead>{t("cllr")}</TableHead>
                      <TableHead>{t("content")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {messagesLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 5 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : filteredMessages?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                          <MessageSquare className="h-8 w-8 mx-auto mb-3 opacity-20" />
                          <p className="text-sm font-medium">{t("noData")}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredMessages?.map((message) => (
                        <TableRow key={message.id}>
                          <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {message.time ? format(new Date(message.time), "yyyy-MM-dd HH:mm") : "—"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{message.country}</TableCell>
                          <TableCell className="font-mono text-sm whitespace-nowrap">{message.number}</TableCell>
                          <TableCell>
                            <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium whitespace-nowrap">
                              {message.cllr}
                            </span>
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                            {message.content || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </MainLayout>
  );
}
