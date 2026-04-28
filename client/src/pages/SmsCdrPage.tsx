import { useState, useMemo } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { Calendar } from "@/components/ui/calendar";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { Search, Copy, Printer, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CalendarIcon, FileDown, FileBarChart } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { Message } from "@shared/schema";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export default function SmsCdrPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isAgent = user?.role === "agent";
  const isClient = user?.role === "client";

  const today = format(new Date(), "yyyy-MM-dd");
  const urlParams = new URLSearchParams(window.location.search);
  const initStartDate = urlParams.get("startDate") || `${today}T00:00:00`;
  const initEndDate = urlParams.get("endDate") || `${today}T23:59:59`;
  const initFilterRange = urlParams.get("filterRange") || "";
  const initFilterClient = urlParams.get("filterClient") || "";
  const initSearchNumber = urlParams.get("searchNumber") || "";
  const initSearchCli = urlParams.get("searchCli") || "";
  const [startDate, setStartDate] = useState(initStartDate);
  const [endDate, setEndDate] = useState(initEndDate);
  const [filterRange, setFilterRange] = useState<string>(initFilterRange);
  const [filterClient, setFilterClient] = useState<string>(initFilterClient);
  const [searchNumber, setSearchNumber] = useState(initSearchNumber);
  const [searchCli, setSearchCli] = useState(initSearchCli);
  const [recordsPerPage, setRecordsPerPage] = useState<string>("25");
  const [generalSearch, setGeneralSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState<string>("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: initStartDate,
    endDate: initEndDate,
    filterRange: initFilterRange,
    filterClient: initFilterClient,
    searchNumber: initSearchNumber,
    searchCli: initSearchCli,
  });

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ["/api/messages/cdr", appliedFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (user?.id) params.append("userId", user.id);
      if (appliedFilters.startDate) params.append("startDate", appliedFilters.startDate.replace("T", " "));
      if (appliedFilters.endDate) params.append("endDate", appliedFilters.endDate.replace("T", " "));
      if (appliedFilters.searchCli) params.append("cli", appliedFilters.searchCli);
      if (appliedFilters.searchNumber) params.append("number", appliedFilters.searchNumber);
      if (appliedFilters.filterRange && appliedFilters.filterRange !== "") params.append("range", appliedFilters.filterRange);
      if (appliedFilters.filterClient && appliedFilters.filterClient !== "") params.append("client", appliedFilters.filterClient);
      const res = await fetch(`/api/messages/cdr?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch CDR");
      return res.json();
    },
  });

  const { data: rangesData = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/sms-ranges"],
  });

  const { data: clientsData = [] } = useQuery<{ id: string; name: string; email: string }[]>({
    queryKey: ["/api/clients", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await fetch(`/api/clients?userId=${user.id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id,
  });

  const uniqueRanges = useMemo(() => {
    const rangeNames = rangesData.map(r => r.name).filter(Boolean);
    const messageRanges = Array.from(new Set(messages.map(m => m.range).filter(Boolean))) as string[];
    return Array.from(new Set([...rangeNames, ...messageRanges]));
  }, [rangesData, messages]);

  const uniqueClients = useMemo(() => {
    const clientNames = clientsData.map(c => c.name || c.email).filter(Boolean);
    const messageClients = Array.from(new Set(messages.map(m => m.clientName).filter(Boolean))) as string[];
    return Array.from(new Set([...clientNames, ...messageClients]));
  }, [clientsData, messages]);

  const filteredMessages = useMemo(() => {
    if (!generalSearch) return messages;
    const search = generalSearch.toLowerCase();
    return messages.filter(m =>
      m.number?.toLowerCase().includes(search) ||
      m.cllr?.toLowerCase().includes(search) ||
      m.range?.toLowerCase().includes(search) ||
      m.clientName?.toLowerCase().includes(search) ||
      m.content?.toLowerCase().includes(search)
    );
  }, [messages, generalSearch]);

  const formatRow = (m: Message) => {
    const p = parseFloat(m.payout || "0");
    const ap = parseFloat((m as any).agentPayout || "0");
    const cp = parseFloat(m.clientPayout || "0");
    const profit = isAgent ? p - cp : p - ap;
    return {
      date: m.time ? format(new Date(m.time), "yyyy-MM-dd HH:mm:ss") : "-",
      range: m.range || "-",
      number: m.number,
      cli: m.cllr,
      client: m.clientName || "-",
      sms: m.content || "-",
      currency: m.currency || "$",
      payout: p.toFixed(3),
      agentPayout: ap.toFixed(3),
      clientPayout: cp.toFixed(3),
      profit: profit.toFixed(3),
    };
  };

  const sortedMessages = useMemo(() => {
    const sorted = [...filteredMessages];
    sorted.sort((a, b) => {
      const rowA = formatRow(a) as Record<string, string>;
      const rowB = formatRow(b) as Record<string, string>;
      const valA = rowA[sortColumn] || "";
      const valB = rowB[sortColumn] || "";
      const numA = parseFloat(valA);
      const numB = parseFloat(valB);
      if (!isNaN(numA) && !isNaN(numB)) {
        return sortDirection === "asc" ? numA - numB : numB - numA;
      }
      return sortDirection === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
    });
    return sorted;
  }, [filteredMessages, sortColumn, sortDirection]);

  const perPage = recordsPerPage === "all" ? sortedMessages.length : parseInt(recordsPerPage);
  const totalPages = perPage > 0 ? Math.max(1, Math.ceil(sortedMessages.length / perPage)) : 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const visibleRows = recordsPerPage === "all"
    ? sortedMessages
    : sortedMessages.slice(startIndex, startIndex + perPage);

  const summaryTotals = useMemo(() => {
    const totals = { usd: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0 }, eur: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0 }, gbp: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0 } };
    for (const m of filteredMessages) {
      const curr = (m.currency || "$").toLowerCase();
      const key = curr.includes("eur") ? "eur" : curr.includes("gbp") ? "gbp" : "usd";
      const p = parseFloat(m.payout || "0");
      const ap = parseFloat((m as any).agentPayout || "0");
      const cp = parseFloat(m.clientPayout || "0");
      totals[key].payout += p;
      totals[key].agentPayout += ap;
      totals[key].clientPayout += cp;
      totals[key].profit += isAgent ? p - cp : p - ap;
    }
    return { ...totals, totalSms: filteredMessages.length };
  }, [filteredMessages]);

  const handleShowReport = () => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (filterRange) params.set("filterRange", filterRange);
    if (filterClient) params.set("filterClient", filterClient);
    if (searchNumber) params.set("searchNumber", searchNumber);
    if (searchCli) params.set("searchCli", searchCli);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    setAppliedFilters({
      startDate,
      endDate,
      filterRange,
      filterClient,
      searchNumber,
      searchCli,
    });
    setCurrentPage(1);
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const getColumns = () => {
    if (isClient) {
      return [
        { key: "date", label: "Date" },
        { key: "range", label: "Range" },
        { key: "number", label: "Number" },
        { key: "cli", label: "CLI" },
        { key: "sms", label: "SMS" },
        { key: "currency", label: "Currency" },
        { key: "clientPayout", label: "Price" },
      ];
    }
    if (isAgent) {
      return [
        { key: "date", label: "Date" },
        { key: "range", label: "Range" },
        { key: "number", label: "Number" },
        { key: "cli", label: "CLI" },
        { key: "client", label: "Client" },
        { key: "sms", label: "SMS" },
        { key: "currency", label: "Currency" },
        { key: "agentPayout", label: "My Payout" },
        { key: "clientPayout", label: "Client Payout" },
      ];
    }
    return [
      { key: "date", label: "Date" },
      { key: "range", label: "Range" },
      { key: "number", label: "Number" },
      { key: "cli", label: "CLI" },
      { key: "client", label: "Client" },
      { key: "sms", label: "SMS" },
      { key: "currency", label: "Currency" },
      { key: "payout", label: "My Payout" },
      { key: "clientPayout", label: "Client Payout" },
    ];
  };

  const columns = getColumns();

  const handleExportReport = () => {
    const header = columns.map(c => c.label).join(",");
    const data = sortedMessages.map(m => {
      const r = formatRow(m) as Record<string, string>;
      return columns.map(c => `"${(r[c.key] || "").toString().replace(/"/g, '""')}"`).join(",");
    }).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_cdr_report_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
  };

  const handleCopy = () => {
    const header = columns.map(c => c.label).join("\t");
    const data = sortedMessages.map(m => {
      const r = formatRow(m) as Record<string, string>;
      return columns.map(c => r[c.key] || "").join("\t");
    }).join("\n");
    navigator.clipboard.writeText(header + "\n" + data);
  };

  const handleCSV = () => handleExportReport();

  const handleExcel = () => {
    const header = columns.map(c => c.label).join("\t");
    const data = sortedMessages.map(m => {
      const r = formatRow(m) as Record<string, string>;
      return columns.map(c => r[c.key] || "").join("\t");
    }).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "application/vnd.ms-excel" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_cdr_${format(new Date(), "yyyy-MM-dd")}.xls`;
    link.click();
  };

  const generateTableHtml = () => {
    const headerHtml = columns.map(c => `<th>${c.label}</th>`).join("");
    const bodyHtml = sortedMessages.map(m => {
      const r = formatRow(m) as Record<string, string>;
      return `<tr>${columns.map(c => `<td>${r[c.key] || ""}</td>`).join("")}</tr>`;
    }).join("");
    return `<table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
  };

  const handlePDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`<html><head><title>SMS CDR Report</title><style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#b8860b;color:white}tr:nth-child(even){background-color:#f9f9f9}h1{color:#333;font-size:18px}</style></head><body><h1>SMS CDR Report - ${format(new Date(), "yyyy-MM-dd")}</h1>${generateTableHtml()}</body></html>`);
    printWindow.document.close();
    printWindow.print();
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`<html><head><title>SMS CDR</title><style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#b8860b;color:white}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>${generateTableHtml()}</body></html>`);
    printWindow.document.close();
    printWindow.print();
  };

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, safePage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }, [safePage, totalPages]);

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <FileBarChart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">SMS CDR Reports</h1>
            <p className="text-xs text-muted-foreground">Detailed call detail records &amp; billing</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal text-xs h-9",
                        !startDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      {startDate ? format(parseISO(startDate), "yyyy-MM-dd HH:mm:ss") : "Start Date"}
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

                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal text-xs h-9",
                        !endDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      {endDate ? format(parseISO(endDate), "yyyy-MM-dd HH:mm:ss") : "End Date"}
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

                <SearchableSelect
                  options={uniqueRanges.map((r) => ({ value: r, label: r }))}
                  value={filterRange}
                  onValueChange={(v) => setFilterRange(v)}
                  placeholder="Filter Range"
                  allLabel="All Ranges"
                  searchPlaceholder="Search ranges..."
                  contentWidth="w-[220px]"
                />

                <SearchableSelect
                  options={uniqueClients.map((c) => ({ value: c, label: c }))}
                  value={filterClient}
                  onValueChange={(v) => setFilterClient(v)}
                  placeholder="Filter Client"
                  allLabel="All Clients"
                  searchPlaceholder="Search clients..."
                  contentWidth="w-[220px]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={searchNumber}
                  onChange={(e) => setSearchNumber(e.target.value)}
                  placeholder="Search Number"
                  className="w-[180px] text-xs h-9"
                />
                <Input
                  value={searchCli}
                  onChange={(e) => setSearchCli(e.target.value)}
                  placeholder="Search CLI"
                  className="w-[180px] text-xs h-9"
                />
                <Button
                  size="sm"
                  onClick={handleExportReport}
                  className="h-9 bg-amber-600 hover:bg-amber-700 text-white"
                >
                  <FileDown className="h-3.5 w-3.5 mr-1.5" />
                  Export Report
                </Button>
                <Button
                  size="sm"
                  onClick={handleShowReport}
                  className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  Show Report
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Show Records:</span>
                <Select value={recordsPerPage} onValueChange={(v) => { setRecordsPerPage(v); setCurrentPage(1); }}>
                  <SelectTrigger className="w-[75px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="500">500</SelectItem>
                    <SelectItem value="all">All</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1 ml-2">
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={handleCopy}>
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={handleCSV}>CSV</Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={handleExcel}>Excel</Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={handlePDF}>PDF</Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={handlePrint}>
                    <Printer className="h-3 w-3 mr-1" /> Print
                  </Button>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={generalSearch}
                  onChange={(e) => { setGeneralSearch(e.target.value); setCurrentPage(1); }}
                  className="pl-8 w-[200px] text-xs h-8"
                />
              </div>
            </div>

            <div className="border rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      {columns.map(col => (
                        <TableHead
                          key={col.key}
                          className="text-xs font-semibold cursor-pointer select-none whitespace-nowrap hover:bg-muted/80 transition-colors"
                          onClick={() => handleSort(col.key)}
                        >
                          <div className="flex items-center gap-1">
                            {col.label}
                            {sortColumn === col.key && (
                              <span className="text-primary text-[10px]">
                                {sortDirection === "asc" ? "▲" : "▼"}
                              </span>
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={columns.length} className="text-center py-12 text-muted-foreground text-sm">
                          <div className="flex flex-col items-center gap-2">
                            <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                            Loading CDR data...
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : visibleRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={columns.length} className="text-center py-12 text-muted-foreground text-sm">
                          No records found
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleRows.map((msg, idx) => {
                        const r = formatRow(msg) as Record<string, string>;
                        return (
                          <TableRow
                            key={msg.id}
                            className={cn(
                              "hover:bg-muted/30 transition-colors",
                              idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                            )}
                          >
                            {columns.map(col => (
                              <TableCell
                                key={col.key}
                                className={cn(
                                  "text-xs py-2",
                                  (col.key === "number" || col.key === "cli" || col.key === "payout" || col.key === "agentPayout" || col.key === "clientPayout" || col.key === "profit") && "font-mono",
                                  col.key === "sms" && "max-w-[250px] truncate",
                                  col.key === "date" && "whitespace-nowrap",
                                  (col.key === "payout" || col.key === "agentPayout" || col.key === "clientPayout" || col.key === "profit") && "text-amber-600 dark:text-amber-400",
                                  col.key === "client" && "font-semibold text-primary"
                                )}
                              >
                                {r[col.key] || "-"}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {isClient && filteredMessages.length > 0 && (
                <div className="border-t border-border/50 bg-gradient-to-r from-muted/30 to-muted/10 p-3">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Total SMS</p>
                      <p className="text-2xl font-bold text-primary">{summaryTotals.totalSms}</p>
                    </div>
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Total Price</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">${summaryTotals.usd.clientPayout.toFixed(3)}</p>
                        {summaryTotals.eur.clientPayout > 0 && <p className="text-xs font-semibold text-emerald-600/80 font-mono">€{summaryTotals.eur.clientPayout.toFixed(3)}</p>}
                        {summaryTotals.gbp.clientPayout > 0 && <p className="text-xs font-semibold text-emerald-600/80 font-mono">£{summaryTotals.gbp.clientPayout.toFixed(3)}</p>}
                      </div>
                    </div>
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Avg Price / SMS</p>
                      <p className="text-sm font-bold text-blue-600 dark:text-blue-400 font-mono">
                        ${summaryTotals.totalSms > 0 ? (summaryTotals.usd.clientPayout / summaryTotals.totalSms).toFixed(4) : "0.0000"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
              {!isClient && filteredMessages.length > 0 && (
                <div className="border-t border-border/50 bg-gradient-to-r from-muted/30 to-muted/10 p-3">
                  <div className={cn("grid gap-3", isAdmin ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 md:grid-cols-3")}>
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Total SMS</p>
                      <p className="text-2xl font-bold text-primary">{summaryTotals.totalSms}</p>
                    </div>
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">My Payout</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">${(isAgent ? summaryTotals.usd.agentPayout : summaryTotals.usd.payout).toFixed(2)}</p>
                        {(isAgent ? summaryTotals.eur.agentPayout : summaryTotals.eur.payout) > 0 && <p className="text-xs font-semibold text-emerald-600/80 dark:text-emerald-400/80 font-mono">€{(isAgent ? summaryTotals.eur.agentPayout : summaryTotals.eur.payout).toFixed(2)}</p>}
                        {(isAgent ? summaryTotals.gbp.agentPayout : summaryTotals.gbp.payout) > 0 && <p className="text-xs font-semibold text-emerald-600/80 dark:text-emerald-400/80 font-mono">£{(isAgent ? summaryTotals.gbp.agentPayout : summaryTotals.gbp.payout).toFixed(2)}</p>}
                      </div>
                    </div>
                    <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Client Payout</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-blue-600 dark:text-blue-400 font-mono">${summaryTotals.usd.clientPayout.toFixed(2)}</p>
                        {summaryTotals.eur.clientPayout > 0 && <p className="text-xs font-semibold text-blue-600/80 dark:text-blue-400/80 font-mono">€{summaryTotals.eur.clientPayout.toFixed(2)}</p>}
                        {summaryTotals.gbp.clientPayout > 0 && <p className="text-xs font-semibold text-blue-600/80 dark:text-blue-400/80 font-mono">£{summaryTotals.gbp.clientPayout.toFixed(2)}</p>}
                      </div>
                    </div>
                    {!isClient && (
                      <div className="bg-background rounded-lg p-3 border border-border/50 shadow-sm">
                        <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Profit</p>
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-violet-600 dark:text-violet-400 font-mono">${summaryTotals.usd.profit.toFixed(2)}</p>
                          {summaryTotals.eur.profit > 0 && <p className="text-xs font-semibold text-violet-600/80 dark:text-violet-400/80 font-mono">€{summaryTotals.eur.profit.toFixed(2)}</p>}
                          {summaryTotals.gbp.profit > 0 && <p className="text-xs font-semibold text-violet-600/80 dark:text-violet-400/80 font-mono">£{summaryTotals.gbp.profit.toFixed(2)}</p>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs text-muted-foreground">
                Showing {sortedMessages.length > 0 ? startIndex + 1 : 0} to {Math.min(startIndex + perPage, sortedMessages.length)} of {sortedMessages.length} entries
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage(1)}
                    disabled={safePage <= 1}
                  >
                    <ChevronsLeft className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  {pageNumbers.map(p => (
                    <Button
                      key={p}
                      size="sm"
                      variant={p === safePage ? "default" : "outline"}
                      className={cn("h-7 w-7 p-0 text-xs", p === safePage && "bg-primary text-primary-foreground")}
                      onClick={() => setCurrentPage(p)}
                    >
                      {p}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={safePage >= totalPages}
                  >
                    <ChevronsRight className="h-3 w-3" />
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

