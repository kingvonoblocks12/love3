import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { format, parseISO } from "date-fns";
import { cn, formatDateTime } from "@/lib/utils";
import {
  FileBarChart,
  Search,
  Copy,
  Printer,
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  Settings2,
  Users,
  Layers,
  RefreshCw,
  MessageSquare,
  Clock,
  CalendarDays,
  DollarSign,
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import type { Message } from "@shared/schema";

interface MessageWithUser extends Message {
  userName: string | null;
  userRole: string | null;
}

const ALL_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "provider", label: "Provider" },
  { key: "range", label: "Range" },
  { key: "type", label: "Type" },
  { key: "number", label: "Number" },
  { key: "cli", label: "CLI" },
  { key: "sms", label: "SMS" },
  { key: "agent", label: "Agent" },
  { key: "manager", label: "Manager" },
  { key: "currency", label: "Currency" },
  { key: "myPayout", label: "My Payout" },
  { key: "agentPayout", label: "Agent Payout" },
  { key: "cause", label: "Cause" },
  { key: "ip", label: "IP" },
] as const;

type ColumnKey = (typeof ALL_COLUMNS)[number]["key"];

const GROUP_BY_OPTIONS = [
  { key: "date", label: "Date" },
  { key: "provider", label: "Provider" },
  { key: "range", label: "Range" },
  { key: "agent", label: "Agent" },
  { key: "number", label: "Number" },
  { key: "cli", label: "CLI" },
] as const;

export default function IncomingMessagesPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isAgent = user?.role === "agent";
  const isClient = user?.role === "client";

  const getRoleColumns = (): typeof ALL_COLUMNS[number][] => {
    if (isClient) {
      return [
        { key: "date", label: "Date" },
        { key: "range", label: "Range" },
        { key: "number", label: "Number" },
        { key: "cli", label: "CLI" },
        { key: "sms", label: "SMS" },
      ];
    }
    if (isAgent) {
      return [
        { key: "date", label: "Date" },
        { key: "range", label: "Range" },
        { key: "number", label: "Number" },
        { key: "cli", label: "CLI" },
        { key: "sms", label: "SMS" },
        { key: "myPayout", label: "My Payout" },
      ];
    }
    return [...ALL_COLUMNS];
  };

  const roleColumns = getRoleColumns();

  const getUtcToday = () => new Date().toISOString().split("T")[0];
  const urlParams = new URLSearchParams(window.location.search);
  const initStartDate = urlParams.get("startDate") || `${getUtcToday()}T00:00:00`;
  const initEndDate = urlParams.get("endDate") || `${getUtcToday()}T23:59:59`;
  const initFilterProvider = urlParams.get("filterProvider") || "";
  const initFilterRange = urlParams.get("filterRange") || "";
  const initFilterAgent = urlParams.get("filterAgent") || "";
  const initSearchNumber = urlParams.get("searchNumber") || "";
  const initSearchCli = urlParams.get("searchCli") || "";

  const [startDate, setStartDate] = useState(initStartDate);
  const [endDate, setEndDate] = useState(initEndDate);
  const [filterProvider, setFilterProvider] = useState(initFilterProvider);
  const [filterRange, setFilterRange] = useState(initFilterRange);
  const [filterAgent, setFilterAgent] = useState(initFilterAgent);
  const [searchNumber, setSearchNumber] = useState(initSearchNumber);
  const [searchCli, setSearchCli] = useState(initSearchCli);
  const [recordsPerPage, setRecordsPerPage] = useState("25");
  const [generalSearch, setGeneralSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [groupBy, setGroupBy] = useState<string[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(
    new Set(ALL_COLUMNS.map((c) => c.key))
  );

  const [agentSearch, setAgentSearch] = useState("");
  const [rangeSearch, setRangeSearch] = useState("");
  const [agentPopoverOpen, setAgentPopoverOpen] = useState(false);
  const [rangePopoverOpen, setRangePopoverOpen] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState({
    startDate: initStartDate,
    endDate: initEndDate,
    filterProvider: initFilterProvider,
    filterRange: initFilterRange,
    filterAgent: initFilterAgent,
    searchNumber: initSearchNumber,
    searchCli: initSearchCli,
  });

  const { data: messages = [], isLoading } = useQuery<MessageWithUser[]>({
    queryKey: ["/api/messages/with-users", user?.id, appliedFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (user?.id) params.append("userId", user.id);
      if (appliedFilters.startDate) params.append("startDate", appliedFilters.startDate.replace("T", " "));
      if (appliedFilters.endDate) params.append("endDate", appliedFilters.endDate.replace("T", " "));
      if (appliedFilters.filterProvider && appliedFilters.filterProvider !== "") params.append("provider", appliedFilters.filterProvider);
      if (appliedFilters.filterRange && appliedFilters.filterRange !== "") params.append("range", appliedFilters.filterRange);
      if (appliedFilters.filterAgent && appliedFilters.filterAgent !== "") params.append("agent", appliedFilters.filterAgent);
      if (appliedFilters.searchNumber) params.append("searchNumber", appliedFilters.searchNumber);
      if (appliedFilters.searchCli) params.append("searchCli", appliedFilters.searchCli);
      const res = await fetch(`/api/messages/with-users?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch messages");
      return res.json();
    },
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: smsProviders = [] } = useQuery<{ id: string; providerName: string }[]>({
    queryKey: ["/api/sms-providers", user?.id],
  });

  const { data: allUsers = [] } = useQuery<{ id: string; username: string; role: string }[]>({
    queryKey: ["/api/admin/all-users", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/all-users?adminId=${user?.id}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id && (isAdmin),
    staleTime: 60000,
  });

  const { data: allSmsRanges = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/sms-ranges"],
    staleTime: 60000,
  });

  const { data: stats, isLoading: statsLoading } = useQuery<{
    today: number; yesterday: number; week: number; month: number; monthPayment: number; year: number;
  }>({ queryKey: ["/api/stats"] });

  const { data: adminStats, isLoading: adminStatsLoading } = useQuery<{
    smsToday: number; yesterdaySms: number; smsThisWeek: number;
    paymentThisMonth: number; paymentThisMonthEgp: number; exchangeRate: number;
  }>({ queryKey: ["/api/admin-dashboard-stats"], enabled: isAdmin, refetchInterval: 15000, placeholderData: (prev) => prev });

  const uniqueProviders = useMemo(() => {
    const providerNames = smsProviders.map((p) => p.providerName).filter(Boolean);
    const msgProviders = Array.from(new Set(messages.map((m) => m.provider).filter(Boolean))) as string[];
    return Array.from(new Set([...providerNames, ...msgProviders]));
  }, [smsProviders, messages]);

  const uniqueRanges = useMemo(() => {
    const apiRangeNames = allSmsRanges.map((r) => r.name).filter(Boolean) as string[];
    const msgRanges = Array.from(new Set(messages.map((m) => m.range).filter(Boolean))) as string[];
    return Array.from(new Set([...apiRangeNames, ...msgRanges]));
  }, [allSmsRanges, messages]);

  const uniqueAgents = useMemo(() => {
    const apiUsernames = allUsers.map((u) => u.username).filter(Boolean) as string[];
    const msgAgents = messages.map((m) => m.agentName).filter(Boolean) as string[];
    const msgUserNames = messages.map((m) => m.userName).filter(Boolean) as string[];
    return Array.from(new Set([...apiUsernames, ...msgAgents, ...msgUserNames]));
  }, [allUsers, messages]);

  const filteredMessages = useMemo(() => {
    if (!generalSearch) return messages;
    const search = generalSearch.toLowerCase();
    return messages.filter(
      (m) =>
        m.number?.toLowerCase().includes(search) ||
        m.cllr?.toLowerCase().includes(search) ||
        m.range?.toLowerCase().includes(search) ||
        m.content?.toLowerCase().includes(search) ||
        m.provider?.toLowerCase().includes(search) ||
        m.agentName?.toLowerCase().includes(search) ||
        m.managerName?.toLowerCase().includes(search) ||
        m.userName?.toLowerCase().includes(search) ||
        m.cause?.toLowerCase().includes(search) ||
        m.ip?.toLowerCase().includes(search)
    );
  }, [messages, generalSearch]);

  const perPage = recordsPerPage === "all" ? filteredMessages.length : parseInt(recordsPerPage);
  const totalPages = perPage > 0 ? Math.max(1, Math.ceil(filteredMessages.length / perPage)) : 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const visibleRows =
    recordsPerPage === "all"
      ? filteredMessages
      : filteredMessages.slice(startIndex, startIndex + perPage);

  const applyFilters = (overrides: Partial<typeof appliedFilters> = {}) => {
    const next = {
      startDate,
      endDate,
      filterProvider,
      filterRange,
      filterAgent,
      searchNumber,
      searchCli,
      ...overrides,
    };
    const params = new URLSearchParams();
    if (next.startDate) params.set("startDate", next.startDate);
    if (next.endDate) params.set("endDate", next.endDate);
    if (next.filterProvider) params.set("filterProvider", next.filterProvider);
    if (next.filterRange) params.set("filterRange", next.filterRange);
    if (next.filterAgent) params.set("filterAgent", next.filterAgent);
    if (next.searchNumber) params.set("searchNumber", next.searchNumber);
    if (next.searchCli) params.set("searchCli", next.searchCli);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    setAppliedFilters(next);
    setCurrentPage(1);
  };

  const handleShowReport = () => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (filterProvider) params.set("filterProvider", filterProvider);
    if (filterRange) params.set("filterRange", filterRange);
    if (filterAgent) params.set("filterAgent", filterAgent);
    if (searchNumber) params.set("searchNumber", searchNumber);
    if (searchCli) params.set("searchCli", searchCli);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    window.location.reload();
  };

  const handleSelectAgent = (agent: string) => {
    setFilterAgent(agent);
    setAgentPopoverOpen(false);
    setAgentSearch("");
    applyFilters({ filterAgent: agent });
  };

  const handleSelectRange = (range: string) => {
    setFilterRange(range);
    setRangePopoverOpen(false);
    setRangeSearch("");
    applyFilters({ filterRange: range });
  };

  const formatRow = (m: MessageWithUser) => ({
    date: m.time ? formatDateTime(m.time, language === "ar" ? "ar" : "en") : "-",
    provider: m.provider || "-",
    range: m.range || "-",
    type: m.type || "General",
    number: m.number,
    cli: m.cllr,
    sms: m.content || "-",
    agent: m.agentName || m.userName || "-",
    manager: m.managerName || "-",
    currency: m.currency || "$",
    myPayout: m.payout || "0.00",
    agentPayout: m.agentPayout || "0.00",
    cause: m.cause || "Success",
    ip: m.ip || "-",
  });

  const getActiveCols = () => {
    if (isAgent || isClient) return roleColumns;
    return ALL_COLUMNS.filter((c) => visibleColumns.has(c.key));
  };

  const handleExportReport = () => {
    const cols = getActiveCols();
    const header = cols.map((c) => c.label).join(",");
    const data = filteredMessages
      .map((m) => {
        const r = formatRow(m) as Record<string, string>;
        return cols.map((c) => `"${(r[c.key] || "").toString().replace(/"/g, '""')}"`).join(",");
      })
      .join("\n");
    const blob = new Blob([header + "\n" + data], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_report_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
  };

  const handleCopy = () => {
    const cols = getActiveCols();
    const header = cols.map((c) => c.label).join("\t");
    const data = filteredMessages
      .map((m) => {
        const r = formatRow(m) as Record<string, string>;
        return cols.map((c) => r[c.key] || "").join("\t");
      })
      .join("\n");
    navigator.clipboard.writeText(header + "\n" + data);
  };

  const handleCSV = () => handleExportReport();

  const handleExcel = () => {
    const cols = getActiveCols();
    const header = cols.map((c) => c.label).join("\t");
    const data = filteredMessages
      .map((m) => {
        const r = formatRow(m) as Record<string, string>;
        return cols.map((c) => r[c.key] || "").join("\t");
      })
      .join("\n");
    const blob = new Blob([header + "\n" + data], { type: "application/vnd.ms-excel" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_report_${format(new Date(), "yyyy-MM-dd")}.xls`;
    link.click();
  };

  const generateTableHtml = () => {
    const cols = getActiveCols();
    return `<table><thead><tr>${cols.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead><tbody>${filteredMessages
      .map((m) => {
        const r = formatRow(m) as Record<string, string>;
        return `<tr>${cols.map((c) => `<td>${r[c.key] || ""}</td>`).join("")}</tr>`;
      })
      .join("")}</tbody></table>`;
  };

  const handlePDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(
      `<html><head><title>SMS Reports</title><style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#4A90A4;color:white}tr:nth-child(even){background-color:#f9f9f9}h1{color:#333;font-size:18px}</style></head><body><h1>SMS Reports & Stats - ${format(new Date(), "yyyy-MM-dd")}</h1>${generateTableHtml()}</body></html>`
    );
    printWindow.document.close();
    printWindow.print();
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(
      `<html><head><title>SMS Reports</title><style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#4A90A4;color:white}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>${generateTableHtml()}</body></html>`
    );
    printWindow.document.close();
    printWindow.print();
  };

  const toggleGroupBy = (key: string) => {
    setGroupBy((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleColumn = (key: ColumnKey) => {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, safePage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  const filteredAgents = useMemo(() => {
    if (!agentSearch) return uniqueAgents;
    return uniqueAgents.filter((a) => a.toLowerCase().includes(agentSearch.toLowerCase()));
  }, [uniqueAgents, agentSearch]);

  const filteredRanges = useMemo(() => {
    if (!rangeSearch) return uniqueRanges;
    return uniqueRanges.filter((r) => r.toLowerCase().includes(rangeSearch.toLowerCase()));
  }, [uniqueRanges, rangeSearch]);

  const isColHighlighted = (colKey: string) => groupBy.includes(colKey);

  const todaySms = isAdmin ? (adminStats?.smsToday ?? stats?.today ?? 0) : (stats?.today ?? 0);
  const yesterdaySms = isAdmin ? (adminStats?.yesterdaySms ?? stats?.yesterday ?? 0) : (stats?.yesterday ?? 0);
  const weekSms = isAdmin ? (adminStats?.smsThisWeek ?? stats?.week ?? 0) : (stats?.week ?? 0);
  const monthPayment = isAdmin
    ? `$${(adminStats?.paymentThisMonth ?? 0).toFixed(2)}`
    : `$${(stats?.monthPayment ?? 0).toFixed(2)}`;
  const loadingStats = isAdmin ? adminStatsLoading : statsLoading;

  const statCards = [
    {
      title: "Today SMS", value: todaySms, subtitle: "Received today",
      icon: MessageSquare, trend: "up" as const, delay: 0.05,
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
      gradient: "bg-gradient-to-br from-indigo-600 to-indigo-400",
      border: "border-indigo-200/60 dark:border-indigo-800/40",
      glow: "rgba(99,102,241,0.25)",
    },
    {
      title: "Monthly Revenue", value: monthPayment, subtitle: "Current month",
      icon: DollarSign, trend: "up" as const, delay: 0.20,
      gradient: "bg-gradient-to-br from-emerald-600 to-emerald-400",
      border: "border-emerald-200/60 dark:border-emerald-800/40",
      glow: "rgba(16,185,129,0.25)",
    },
  ];

  return (
    <MainLayout>
      <div className="space-y-4">
        {/* Statistics Grid */}
        <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4 pb-2">
          {statCards.map((stat, i) => (
            <StatCard key={i} {...stat} isLoading={loadingStats} />
          ))}
        </div>

        {/* Page Header */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <FileBarChart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">SMS Stats & Reports</h1>
            <p className="text-xs text-muted-foreground" data-testid="text-breadcrumb">All incoming CDR records &amp; analytics</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardContent className="pt-4 space-y-3">

            {/* Row 1: Date pickers */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Start Date */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-[200px] justify-start text-left font-normal text-xs", !startDate && "text-muted-foreground")}
                    data-testid="button-start-date-picker"
                  >
                    <CalendarIcon className="ltr:mr-2 rtl:ml-2 h-4 w-4" />
                    {startDate ? format(parseISO(startDate), "yyyy-MM-dd HH:mm:ss") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={parseISO(startDate)}
                    onSelect={(date) => {
                      if (date) {
                        const newDate = new Date(date);
                        newDate.setHours(0, 0, 0, 0);
                        setStartDate(format(newDate, "yyyy-MM-dd'T'HH:mm:ss"));
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              {/* End Date */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-[200px] justify-start text-left font-normal text-xs", !endDate && "text-muted-foreground")}
                    data-testid="button-end-date-picker"
                  >
                    <CalendarIcon className="ltr:mr-2 rtl:ml-2 h-4 w-4" />
                    {endDate ? format(parseISO(endDate), "yyyy-MM-dd HH:mm:ss") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={parseISO(endDate)}
                    onSelect={(date) => {
                      if (date) {
                        const newDate = new Date(date);
                        newDate.setHours(23, 59, 59, 999);
                        setEndDate(format(newDate, "yyyy-MM-dd'T'HH:mm:ss"));
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              {/* Manage Agents Popover */}
              <Popover open={agentPopoverOpen} onOpenChange={setAgentPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-[160px] justify-start text-left font-normal text-xs gap-1.5", filterAgent && "border-primary/50 text-primary")}
                    data-testid="button-manage-agents"
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{filterAgent || "Manage Agents"}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-0" align="start">
                  <div className="p-2 border-b border-border/40">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Manage Agents</p>
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                      <Input
                        value={agentSearch}
                        onChange={(e) => setAgentSearch(e.target.value)}
                        placeholder="Search agent..."
                        className="pl-6 h-7 text-xs"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="max-h-52 overflow-y-auto py-1">
                    {filterAgent && (
                      <button
                        className="w-full text-left px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted/60 transition-colors italic"
                        onClick={() => handleSelectAgent("")}
                      >
                        — Clear filter
                      </button>
                    )}
                    {filteredAgents.length === 0 ? (
                      <p className="text-center text-xs text-muted-foreground py-4">No agents found</p>
                    ) : (
                      filteredAgents.map((agent) => (
                        <button
                          key={agent}
                          className={cn(
                            "w-full text-left px-3 py-1.5 text-xs transition-colors hover:bg-muted/60",
                            filterAgent === agent && "bg-primary/10 text-primary font-medium"
                          )}
                          onClick={() => handleSelectAgent(agent)}
                          data-testid={`agent-item-${agent}`}
                        >
                          {agent}
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Manage SMS Ranges Popover */}
              <Popover open={rangePopoverOpen} onOpenChange={setRangePopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-[160px] justify-start text-left font-normal text-xs gap-1.5", filterRange && "border-primary/50 text-primary")}
                    data-testid="button-filter-range"
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{filterRange || "Filter Range"}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-0" align="start">
                  <div className="p-2 border-b border-border/40">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Manage SMS Ranges</p>
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                      <Input
                        value={rangeSearch}
                        onChange={(e) => setRangeSearch(e.target.value)}
                        placeholder="Search range..."
                        className="pl-6 h-7 text-xs"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="max-h-52 overflow-y-auto">
                    <div className="px-3 py-1.5 border-b border-border/30 bg-muted/30">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Name</span>
                    </div>
                    {filterRange && (
                      <button
                        className="w-full text-left px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted/60 transition-colors italic"
                        onClick={() => handleSelectRange("")}
                      >
                        — Clear filter
                      </button>
                    )}
                    {filteredRanges.length === 0 ? (
                      <p className="text-center text-xs text-muted-foreground py-4">No ranges found</p>
                    ) : (
                      filteredRanges.map((range) => (
                        <button
                          key={range}
                          className={cn(
                            "w-full text-left px-3 py-1.5 text-xs transition-colors hover:bg-muted/60",
                            filterRange === range && "bg-primary/10 text-primary font-medium"
                          )}
                          onClick={() => handleSelectRange(range)}
                          data-testid={`range-item-${range}`}
                        >
                          {range}
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              <Input
                value={searchNumber}
                onChange={(e) => setSearchNumber(e.target.value)}
                placeholder="Search Number"
                className="w-[150px] text-xs"
                data-testid="input-search-number"
              />
              <Input
                value={searchCli}
                onChange={(e) => setSearchCli(e.target.value)}
                placeholder="Search CLI"
                className="w-[150px] text-xs"
                data-testid="input-search-cli"
              />
            </div>

            {/* Row 2: Group By + Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-muted-foreground">Group By:</span>
              {GROUP_BY_OPTIONS.map((opt) => (
                <label key={opt.key} className="flex items-center gap-1.5 cursor-pointer">
                  <Checkbox
                    checked={groupBy.includes(opt.key)}
                    onCheckedChange={() => toggleGroupBy(opt.key)}
                    data-testid={`checkbox-groupby-${opt.key}`}
                  />
                  <span className={cn("text-xs transition-colors", groupBy.includes(opt.key) && "text-primary font-medium")}>
                    {opt.label}
                  </span>
                </label>
              ))}

              <div className="ml-auto flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  onClick={handleExportReport}
                  variant="outline"
                  className="gap-1.5 h-8 rounded-lg text-xs"
                  data-testid="button-export-report"
                >
                  Export CSV
                </Button>
                <Button
                  size="sm"
                  onClick={handleShowReport}
                  className="gap-1.5 h-8 rounded-lg text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                  data-testid="button-show-report"
                >
                  <RefreshCw className="h-3 w-3" />
                  Show Report
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm">
          <CardContent className="pt-4 space-y-3">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2" data-testid="text-section-title">
              <span className="inline-block w-1 h-4 rounded-full bg-primary" />
              SMS REPORTS & STATS
            </h2>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  <Input
                    placeholder={t("search")}
                    value={generalSearch}
                    onChange={(e) => {
                      setGeneralSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="pl-7 w-[200px] text-xs"
                    data-testid="input-search-general"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-xs text-muted-foreground">Show Records:</span>
                  <Select
                    value={recordsPerPage}
                    onValueChange={(v) => {
                      setRecordsPerPage(v);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[70px]" data-testid="select-records-per-page">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="all">{t("all")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {!isAgent && !isClient && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="outline" data-testid="button-show-hide-columns">
                        <Settings2 className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                        <span className="text-xs">Show / hide columns</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {ALL_COLUMNS.map((col) => (
                        <DropdownMenuCheckboxItem
                          key={col.key}
                          checked={visibleColumns.has(col.key)}
                          onCheckedChange={() => toggleColumn(col.key)}
                        >
                          {col.label}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Button size="sm" variant="outline" onClick={handleCopy} data-testid="button-copy">
                <Copy className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                <span className="text-xs">Copy</span>
              </Button>
              <Button size="sm" variant="outline" onClick={handleCSV} data-testid="button-csv">
                <span className="text-xs">CSV</span>
              </Button>
              <Button size="sm" variant="outline" onClick={handleExcel} data-testid="button-excel">
                <span className="text-xs">Excel</span>
              </Button>
              <Button size="sm" variant="outline" onClick={handlePDF} data-testid="button-pdf">
                <span className="text-xs">PDF</span>
              </Button>
              <Button size="sm" variant="outline" onClick={handlePrint} data-testid="button-print">
                <Printer className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                <span className="text-xs">Print</span>
              </Button>
            </div>

            <div className="border border-border/40 rounded-xl overflow-auto overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    {(isAgent || isClient ? roleColumns : ALL_COLUMNS.filter(c => visibleColumns.has(c.key))).map(col => (
                      <TableHead
                        key={col.key}
                        className={cn(
                          "text-xs font-semibold transition-colors",
                          isColHighlighted(col.key) && "bg-primary/15 text-primary border-b-2 border-primary/40"
                        )}
                      >
                        {col.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={(isAgent || isClient ? roleColumns : ALL_COLUMNS.filter(c => visibleColumns.has(c.key))).length}
                        className="text-center py-8 text-muted-foreground text-xs"
                      >
                        Loading...
                      </TableCell>
                    </TableRow>
                  ) : visibleRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={(isAgent || isClient ? roleColumns : ALL_COLUMNS.filter(c => visibleColumns.has(c.key))).length}
                        className="text-center py-8 text-muted-foreground text-xs"
                      >
                        {t("noData")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleRows.map((msg) => {
                      const r = formatRow(msg);
                      const activeCols = isAgent || isClient ? roleColumns : ALL_COLUMNS.filter(c => visibleColumns.has(c.key));
                      return (
                        <TableRow key={msg.id} data-testid={`row-message-${msg.id}`}>
                          {activeCols.map(col => (
                            <TableCell
                              key={col.key}
                              className={cn(
                                "text-xs whitespace-nowrap",
                                (col.key === "number" || col.key === "cli" || col.key === "myPayout" || col.key === "agentPayout" || col.key === "ip") ? "font-mono" : "",
                                col.key === "sms" ? "max-w-[200px] truncate" : "",
                                col.key === "agent" ? "font-semibold text-orange-500" : "",
                                isColHighlighted(col.key) && "bg-primary/5"
                              )}
                            >
                              {(r as Record<string, string>)[col.key] || "-"}
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-muted-foreground" data-testid="text-pagination-info">
                Showing {filteredMessages.length > 0 ? startIndex + 1 : 0}-
                {Math.min(startIndex + perPage, filteredMessages.length)} of{" "}
                {filteredMessages.length} entries
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1" data-testid="pagination-controls">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    data-testid="button-prev-page"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  {pageNumbers.map((p) => (
                    <Button
                      key={p}
                      size="sm"
                      variant={p === safePage ? "default" : "outline"}
                      onClick={() => setCurrentPage(p)}
                      data-testid={`button-page-${p}`}
                    >
                      <span className="text-xs">{p}</span>
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    data-testid="button-next-page"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
