// @ts-nocheck
import { useState, useMemo } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Search,
  Copy,
  Printer,
  CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FileDown,
  FileText,
  FileSpreadsheet,
  Download,
  LineChart,
} from "lucide-react";
import type { Message } from "@shared/schema";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type GroupByField = "date" | "month" | "range" | "client" | "number" | "cli";

interface GroupedRow {
  date: string;
  month: string;
  range: string;
  number: string;
  cli: string;
  client: string;
  sms: string;
  currency: string;
  myPayout: number;
  agentPayout: number;
  clientPayout: number;
  profit: number;
  count: number;
}

export default function SmsStatsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isAgent = user?.role === "agent";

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
  const [recordsPerPage, setRecordsPerPage] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState(0);
  const [generalSearch, setGeneralSearch] = useState("");
  const [groupBy, setGroupBy] = useState<Set<GroupByField>>(new Set());
  const [sortCol, setSortCol] = useState<string>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: initStartDate,
    endDate: initEndDate,
    filterRange: initFilterRange,
    filterClient: initFilterClient,
    searchNumber: initSearchNumber,
    searchCli: initSearchCli,
  });

  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: ["/api/messages/cdr", user?.id, appliedFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (!isAdmin && user?.id) params.append("userId", user.id);
      if (appliedFilters.startDate) params.append("startDate", appliedFilters.startDate.replace("T", " "));
      if (appliedFilters.endDate) params.append("endDate", appliedFilters.endDate.replace("T", " "));
      if (appliedFilters.searchCli) params.append("cli", appliedFilters.searchCli);
      if (appliedFilters.searchNumber) params.append("number", appliedFilters.searchNumber);
      const res = await fetch(`/api/messages/cdr?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch CDR");
      return res.json();
    },
  });

  const uniqueRanges = useMemo(() => {
    return Array.from(new Set(messages.map(m => m.range).filter(Boolean))) as string[];
  }, [messages]);

  const uniqueClients = useMemo(() => {
    return Array.from(new Set(messages.map(m => m.clientName).filter(Boolean))) as string[];
  }, [messages]);

  const filteredMessages = useMemo(() => {
    let filtered = messages;
    if (appliedFilters.filterRange && appliedFilters.filterRange !== "") {
      filtered = filtered.filter(m => m.range === appliedFilters.filterRange);
    }
    if (appliedFilters.filterClient && appliedFilters.filterClient !== "") {
      filtered = filtered.filter(m => m.clientName === appliedFilters.filterClient);
    }
    if (generalSearch) {
      const search = generalSearch.toLowerCase();
      filtered = filtered.filter(m =>
        m.number?.toLowerCase().includes(search) ||
        m.cllr?.toLowerCase().includes(search) ||
        m.range?.toLowerCase().includes(search) ||
        m.clientName?.toLowerCase().includes(search) ||
        m.content?.toLowerCase().includes(search)
      );
    }
    return filtered;
  }, [messages, appliedFilters.filterRange, appliedFilters.filterClient, generalSearch]);

  const groupedData = useMemo((): GroupedRow[] => {
    if (groupBy.size === 0) {
      return filteredMessages.map(m => {
        const p = parseFloat(String(m.payout || "0"));
        const ap = parseFloat(String((m as any).agentPayout || "0"));
        const cp = parseFloat(String(m.clientPayout || "0"));
        
        const myPayoutValue = p;
        
        return {
          date: m.time ? format(new Date(m.time), "yyyy-MM-dd HH:mm:ss") : "-",
          month: m.time ? format(new Date(m.time), "yyyy-MM") : "-",
          range: m.range || "-",
          number: m.number || "-",
          cli: m.cllr || "-",
          client: m.clientName || "-",
          sms: m.content || "-",
          currency: m.currency || "$",
          myPayout: myPayoutValue,
          agentPayout: ap,
          clientPayout: cp,
          profit: isAgent ? p - cp : p - ap,
          count: 1,
        };
      });
    }

    const groups = new Map<string, GroupedRow>();
    for (const m of filteredMessages) {
      const dateStr = m.time ? format(new Date(m.time), "yyyy-MM-dd") : "-";
      const monthStr = m.time ? format(new Date(m.time), "yyyy-MM") : "-";
      const curr = m.currency || "$";
      const keyParts: string[] = [];
      if (groupBy.has("date")) keyParts.push(dateStr);
      if (groupBy.has("month")) keyParts.push(monthStr);
      if (groupBy.has("range")) keyParts.push(m.range || "-");
      if (groupBy.has("client")) keyParts.push(m.clientName || "-");
      if (groupBy.has("number")) keyParts.push(m.number || "-");
      if (groupBy.has("cli")) keyParts.push(m.cllr || "-");
      keyParts.push(curr);
      const key = keyParts.join("|||");

      let dateDisplay = "-";
      if (groupBy.has("date")) dateDisplay = dateStr;
      else if (groupBy.has("month")) dateDisplay = monthStr;

      const p = parseFloat(String(m.payout || "0"));
      const ap = parseFloat(String((m as any).agentPayout || "0"));
      const cp = parseFloat(String(m.clientPayout || "0"));
      
      const myPayoutValue = p;
      const profitValue = isAgent ? p - cp : p - ap;

      const existing = groups.get(key);
      if (existing) {
        existing.myPayout += myPayoutValue;
        existing.agentPayout += ap;
        existing.clientPayout += cp;
        existing.profit += profitValue;
        existing.count += 1;
      } else {
        groups.set(key, {
          date: dateDisplay,
          month: groupBy.has("month") ? monthStr : "-",
          range: groupBy.has("range") ? (m.range || "-") : "-",
          number: groupBy.has("number") ? (m.number || "-") : "-",
          cli: groupBy.has("cli") ? (m.cllr || "-") : "-",
          client: groupBy.has("client") ? (m.clientName || "-") : "-",
          sms: `(${1} messages)`,
          currency: curr,
          myPayout: myPayoutValue,
          agentPayout: ap,
          clientPayout: cp,
          profit: profitValue,
          count: 1,
        });
      }
    }

    const result = Array.from(groups.values());
    result.forEach(r => {
      if (groupBy.size > 0) {
        r.sms = `(${r.count} messages)`;
      }
    });
    return result;
  }, [filteredMessages, groupBy, isAgent]);

  const sortedData = useMemo(() => {
    const data = [...groupedData];
    data.sort((a, b) => {
      let aVal: any = (a as any)[sortCol] ?? "";
      let bVal: any = (b as any)[sortCol] ?? "";
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      }
      aVal = String(aVal);
      bVal = String(bVal);
      return sortDir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    return data;
  }, [groupedData, sortCol, sortDir]);

  const totalPages = recordsPerPage === -1 ? 1 : Math.max(1, Math.ceil(sortedData.length / recordsPerPage));
  const visibleRows = recordsPerPage === -1
    ? sortedData
    : sortedData.slice(currentPage * recordsPerPage, (currentPage + 1) * recordsPerPage);
  const showingFrom = sortedData.length === 0 ? 0 : currentPage * (recordsPerPage === -1 ? sortedData.length : recordsPerPage) + 1;
  const showingTo = recordsPerPage === -1 ? sortedData.length : Math.min((currentPage + 1) * recordsPerPage, sortedData.length);

  const statsSummary = useMemo(() => {
    const totals = { 
      usd: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0, myPayout: 0 }, 
      eur: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0, myPayout: 0 }, 
      gbp: { payout: 0, agentPayout: 0, clientPayout: 0, profit: 0, myPayout: 0 } 
    };
    
    for (const m of filteredMessages) {
      const curr = (m.currency || "$").toLowerCase();
      const key = curr.includes("eur") ? "eur" : curr.includes("gbp") ? "gbp" : "usd";
      const p = parseFloat(String(m.payout || "0"));
      const ap = parseFloat(String((m as any).agentPayout || "0"));
      const cp = parseFloat(String(m.clientPayout || "0"));
      
      totals[key].payout += p;
      totals[key].agentPayout += ap;
      totals[key].clientPayout += cp;
      totals[key].profit += isAgent ? p - cp : p - ap;
      totals[key].myPayout += p;
    }
    return { ...totals, totalSms: filteredMessages.length };
  }, [filteredMessages, isAgent]);

  const toggleGroupBy = (field: GroupByField) => {
    setGroupBy(prev => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
    setCurrentPage(0);
  };

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
    setCurrentPage(0);
  };

  const handleShowReport = () => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (searchNumber) params.set("searchNumber", searchNumber);
    if (searchCli) params.set("searchCli", searchCli);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    window.location.reload();
  };

  const handleCopy = () => {
    const header = `Date\tRange\tNumber\tCLI\tClient\tSMS\tCurrency\tMy Payout\tAgent Payout\tClient Payout\tProfit`;
    const data = groupedData.map(r =>
      `${r.date}\t${r.range}\t${r.number}\t${r.cli}\t${r.client}\t${r.sms}\t${r.currency}\t${r.myPayout.toFixed(3)}\t${r.agentPayout.toFixed(3)}\t${r.clientPayout.toFixed(3)}\t${r.profit.toFixed(3)}`
    ).join("\n");
    navigator.clipboard.writeText(header + "\n" + data);
    toast({ title: "Copied", description: "Data copied to clipboard" });
  };

  const handleCSV = () => {
    const header = `Date,Range,Number,CLI,Client,SMS,Currency,My Payout,Agent Payout,Client Payout,Profit`;
    const data = groupedData.map(r =>
      `"${r.date}","${r.range}","${r.number}","${r.cli}","${r.client}","${r.sms.replace(/"/g, '""')}","${r.currency}","${r.myPayout.toFixed(3)}","${r.agentPayout.toFixed(3)}","${r.clientPayout.toFixed(3)}","${r.profit.toFixed(3)}"`
    ).join("\n");
    const blob = new Blob(["\uFEFF" + header + "\n" + data], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_stats_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    toast({ title: "Exported", description: "CSV file downloaded" });
  };

  const handleExcel = () => {
    const data = groupedData.map(r => ({
      Date: r.date,
      Range: r.range,
      Number: r.number,
      CLI: r.cli,
      Client: r.client,
      SMS: r.sms,
      Currency: r.currency,
      "My Payout": r.myPayout.toFixed(3),
      "Agent Payout": r.agentPayout.toFixed(3),
      "Client Payout": r.clientPayout.toFixed(3),
      Profit: r.profit.toFixed(3),
    }));
    
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS Stats");
    XLSX.writeFile(wb, `sms_stats_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast({ title: "Exported", description: "Excel file downloaded" });
  };

  const handlePDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("SMS CDR Stats Report", 14, 15);
    doc.setFontSize(10);
    doc.text(`Period: ${format(parseISO(startDate), "yyyy-MM-dd HH:mm")} to ${format(parseISO(endDate), "yyyy-MM-dd HH:mm")}`, 14, 22);
    
    const headers = ["Date", "Range", "Number", "CLI", "Client", "SMS", "Curr", "My", "Agent", "Client", "Profit"];
    const body = groupedData.slice(0, 500).map(r => [
      r.date, r.range, r.number, r.cli, r.client, r.sms, r.currency, 
      r.myPayout.toFixed(3), r.agentPayout.toFixed(3), r.clientPayout.toFixed(3), r.profit.toFixed(3)
    ]);
    
    autoTable(doc, {
      head: [headers],
      body: body,
      startY: 30,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [184, 134, 11], textColor: 255 },
    });
    
    doc.save(`sms_stats_${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast({ title: "Exported", description: "PDF file downloaded" });
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    
    const tableHtml = groupedData.slice(0, 1000).map(r => 
      `<tr><td>${r.date}</td><td>${r.range}</td><td>${r.number}</td><td>${r.cli}</td><td>${r.client}</td><td>${r.sms}</td><td>${r.currency}</td><td>${r.myPayout.toFixed(3)}</td><td>${r.agentPayout.toFixed(3)}</td><td>${r.clientPayout.toFixed(3)}</td><td>${r.profit.toFixed(3)}</td></tr>`
    ).join("");
    
    printWindow.document.write(`
      <html>
        <head>
          <title>SMS CDR Stats</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #b8860b; font-size: 24px; }
            h2 { color: #666; font-size: 14px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; }
            th { background-color: #b8860b; color: white; padding: 8px; text-align: left; font-size: 11px; }
            td { border: 1px solid #ddd; padding: 6px; font-size: 10px; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .summary { margin-top: 20px; padding: 10px; background-color: #f0f0f0; }
            @media print { th { background-color: #b8860b !important; color: white !important; } }
          </style>
        </head>
        <body>
          <h1>SMS CDR Stats Report</h1>
          <h2>Period: ${format(parseISO(startDate), "yyyy-MM-dd HH:mm")} to ${format(parseISO(endDate), "yyyy-MM-dd HH:mm")}</h2>
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Range</th><th>Number</th><th>CLI</th><th>Client</th>
                <th>SMS</th><th>Curr</th><th>My</th><th>Agent</th><th>Client</th><th>Profit</th>
              </tr>
            </thead>
            <tbody>${tableHtml}</tbody>
          </table>
          <div class="summary">
            <p><strong>Total SMS:</strong> ${statsSummary.totalSms}</p>
            <p><strong>Total My Payout:</strong> USD $${statsSummary.usd.myPayout.toFixed(2)} / EUR €${statsSummary.eur.myPayout.toFixed(2)} / GBP £${statsSummary.gbp.myPayout.toFixed(2)}</p>
            <p><strong>Total Agent Payout:</strong> USD $${statsSummary.usd.agentPayout.toFixed(2)} / EUR €${statsSummary.eur.agentPayout.toFixed(2)} / GBP £${statsSummary.gbp.agentPayout.toFixed(2)}</p>
            <p><strong>Total Profit:</strong> USD $${statsSummary.usd.profit.toFixed(2)} / EUR €${statsSummary.eur.profit.toFixed(2)} / GBP £${statsSummary.gbp.profit.toFixed(2)}</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const groupByFields: { key: GroupByField; label: string }[] = [
    { key: "date", label: "Date" },
    { key: "month", label: "Month" },
    { key: "range", label: "Range" },
    { key: "client", label: "Client" },
    { key: "number", label: "Number" },
    { key: "cli", label: "CLI" },
  ];

  const hasGrouping = groupBy.size > 0;
  const showDate = !hasGrouping || groupBy.has("date") || groupBy.has("month");
  const showRange = !hasGrouping || groupBy.has("range");
  const showNumber = !hasGrouping || groupBy.has("number");
  const showCli = !hasGrouping || groupBy.has("cli");
  const showClient = !hasGrouping || groupBy.has("client");
  const showSms = !hasGrouping;
  const visibleDataCols = [showDate, showRange, showNumber, showCli, showClient].filter(Boolean).length;

  const SortableHead = ({ col, children, className }: { col: string; children: React.ReactNode; className?: string }) => (
    <TableHead
      className={cn("text-xs font-semibold cursor-pointer select-none hover:bg-muted/60 transition-colors", className)}
      onClick={() => handleSort(col)}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortCol === col && (
          <span className="text-[10px] opacity-70">{sortDir === "asc" ? "▲" : "▼"}</span>
        )}
      </div>
    </TableHead>
  );

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(0, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible);
    if (end - start < maxVisible) start = Math.max(0, end - maxVisible);
    for (let i = start; i < end; i++) pages.push(i);
    return pages;
  }, [currentPage, totalPages]);

  const getCurrencySymbol = (currency: string) => {
    switch (currency) {
      case "EUR": return "€";
      case "GBP": return "£";
      case "EGP": return "E£";
      default: return "$";
    }
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <LineChart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">SMS CDR Stats</h1>
            <p className="text-xs text-muted-foreground">Detailed CDR statistics &amp; grouped reports</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/40">
            <div className="space-y-4">
              {/* Date filters row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">Start Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-9",
                          !startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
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
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">End Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-9",
                          !endDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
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
                </div>

              </div>

              {/* Second row: search inputs and group by */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Search Number</label>
                    <Input
                      value={searchNumber}
                      onChange={(e) => setSearchNumber(e.target.value)}
                      placeholder="Enter number..."
                      className="h-9"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Search CLI</label>
                    <Input
                      value={searchCli}
                      onChange={(e) => setSearchCli(e.target.value)}
                      placeholder="Enter CLI..."
                      className="h-9"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Group By</label>
                    <div className="flex flex-wrap items-center gap-3 p-2 bg-muted/30 rounded-md border border-border/50">
                      {groupByFields.map(({ key, label }) => (
                        <label key={key} className="flex items-center gap-1.5 cursor-pointer text-xs">
                          <Checkbox
                            checked={groupBy.has(key)}
                            onCheckedChange={() => toggleGroupBy(key)}
                            className="h-3.5 w-3.5"
                          />
                          <span className="text-xs">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleShowReport}
                      className="h-9 px-4"
                    >
                      <Search className="h-3.5 w-3.5 mr-1.5" />
                      Show Report
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-4">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Show Records:</span>
                <Select value={String(recordsPerPage)} onValueChange={(v) => { setRecordsPerPage(Number(v)); setCurrentPage(0); }}>
                  <SelectTrigger className="w-[70px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="500">500</SelectItem>
                    <SelectItem value="-1">All</SelectItem>
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-1 border-l pl-2 ml-1">
                  <Button size="sm" variant="outline" onClick={handleCopy} className="h-7 px-2 text-[11px]">
                    <Copy className="h-3 w-3 mr-1" />Copy
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleCSV} className="h-7 px-2 text-[11px]">
                    CSV
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleExcel} className="h-7 px-2 text-[11px]">
                    Excel
                  </Button>
                  <Button size="sm" variant="outline" onClick={handlePDF} className="h-7 px-2 text-[11px]">
                    PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={handlePrint} className="h-7 px-2 text-[11px]">
                    <Printer className="h-3 w-3 mr-1" />Print
                  </Button>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search in results..."
                  value={generalSearch}
                  onChange={(e) => { setGeneralSearch(e.target.value); setCurrentPage(0); }}
                  className="pl-8 w-[220px] h-8 text-xs"
                />
              </div>
            </div>

            {/* Table */}
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      {showDate && <SortableHead col="date">Date</SortableHead>}
                      {showRange && <SortableHead col="range">Range</SortableHead>}
                      {showNumber && <SortableHead col="number">Number</SortableHead>}
                      {showCli && <SortableHead col="cli">CLI</SortableHead>}
                      {showClient && <SortableHead col="client">Client</SortableHead>}
                      {hasGrouping && <SortableHead col="count">SMS</SortableHead>}
                      {showSms && <TableHead className="text-xs font-semibold">SMS</TableHead>}
                      <SortableHead col="currency">Curr</SortableHead>
                      <SortableHead col="myPayout">My Payout</SortableHead>
                      <SortableHead col="agentPayout">Agent Payout</SortableHead>
                      <SortableHead col="clientPayout">Client Payout</SortableHead>
                      <SortableHead col="profit">Profit</SortableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={12} className="text-center py-12 text-muted-foreground">
                          <div className="flex flex-col items-center gap-2">
                            <FileText className="h-12 w-12 text-muted-foreground/30" />
                            <p>No data available</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleRows.map((row, idx) => {
                        const currencySymbol = getCurrencySymbol(row.currency);
                        return (
                          <TableRow key={idx} className={cn(
                            "hover:bg-primary/5 transition-colors",
                            idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                          )}>
                            {showDate && <TableCell className="text-xs whitespace-nowrap">{row.date}</TableCell>}
                            {showRange && <TableCell className="text-xs">{row.range}</TableCell>}
                            {showNumber && <TableCell className="text-xs font-mono">{row.number}</TableCell>}
                            {showCli && <TableCell className="text-xs font-mono">{row.cli}</TableCell>}
                            {showClient && <TableCell className="text-xs font-medium text-primary">{row.client}</TableCell>}
                            {hasGrouping && <TableCell className="text-xs font-semibold">{row.count}</TableCell>}
                            {showSms && <TableCell className="text-xs max-w-[200px] truncate">{row.sms}</TableCell>}
                            <TableCell className="text-xs">{row.currency}</TableCell>
                            <TableCell className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                              {currencySymbol}{row.myPayout.toFixed(3)}
                            </TableCell>
                            <TableCell className="text-xs font-mono text-orange-500 dark:text-orange-400">
                              {currencySymbol}{row.agentPayout.toFixed(3)}
                            </TableCell>
                            <TableCell className="text-xs font-mono text-blue-600 dark:text-blue-400">
                              {currencySymbol}{row.clientPayout.toFixed(3)}
                            </TableCell>
                            <TableCell className="text-xs font-mono text-violet-600 dark:text-violet-400">
                              {currencySymbol}{row.profit.toFixed(3)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Summary footer */}
              {sortedData.length > 0 && (
                <div className="border-t border-border/50 bg-gradient-to-r from-muted/30 to-muted/10 p-3">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="bg-background rounded-lg p-3 shadow-sm border border-border/50">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Total SMS</p>
                      <p className="text-2xl font-bold text-primary">{statsSummary.totalSms}</p>
                    </div>
                    <div className="bg-background rounded-lg p-3 shadow-sm border border-border/50">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">My Payout</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">${statsSummary.usd.myPayout.toFixed(2)}</p>
                        {statsSummary.eur.myPayout > 0 && <p className="text-xs font-semibold text-emerald-600/80 dark:text-emerald-400/80 font-mono">€{statsSummary.eur.myPayout.toFixed(2)}</p>}
                        {statsSummary.gbp.myPayout > 0 && <p className="text-xs font-semibold text-emerald-600/80 dark:text-emerald-400/80 font-mono">£{statsSummary.gbp.myPayout.toFixed(2)}</p>}
                      </div>
                    </div>
                    <div className="bg-background rounded-lg p-3 shadow-sm border border-border/50">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Agent Payout</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-orange-500 dark:text-orange-400 font-mono">${statsSummary.usd.agentPayout.toFixed(2)}</p>
                        {statsSummary.eur.agentPayout > 0 && <p className="text-xs font-semibold text-orange-500/80 font-mono">€{statsSummary.eur.agentPayout.toFixed(2)}</p>}
                        {statsSummary.gbp.agentPayout > 0 && <p className="text-xs font-semibold text-orange-500/80 font-mono">£{statsSummary.gbp.agentPayout.toFixed(2)}</p>}
                      </div>
                    </div>
                    <div className="bg-background rounded-lg p-3 shadow-sm border border-border/50">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Client Payout</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-blue-600 dark:text-blue-400 font-mono">${statsSummary.usd.clientPayout.toFixed(2)}</p>
                        {statsSummary.eur.clientPayout > 0 && <p className="text-xs font-semibold text-blue-600/80 dark:text-blue-400/80 font-mono">€{statsSummary.eur.clientPayout.toFixed(2)}</p>}
                        {statsSummary.gbp.clientPayout > 0 && <p className="text-xs font-semibold text-blue-600/80 dark:text-blue-400/80 font-mono">£{statsSummary.gbp.clientPayout.toFixed(2)}</p>}
                      </div>
                    </div>
                    <div className="bg-background rounded-lg p-3 shadow-sm border border-border/50">
                      <p className="text-[11px] text-muted-foreground font-medium mb-1.5">Profit</p>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-violet-600 dark:text-violet-400 font-mono">${statsSummary.usd.profit.toFixed(2)}</p>
                        {statsSummary.eur.profit > 0 && <p className="text-xs font-semibold text-violet-600/80 dark:text-violet-400/80 font-mono">€{statsSummary.eur.profit.toFixed(2)}</p>}
                        {statsSummary.gbp.profit > 0 && <p className="text-xs font-semibold text-violet-600/80 dark:text-violet-400/80 font-mono">£{statsSummary.gbp.profit.toFixed(2)}</p>}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-xs text-muted-foreground">
                Showing {showingFrom} to {showingTo} of {sortedData.length} entries
              </p>

              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setCurrentPage(0)} disabled={currentPage === 0}>
                    <ChevronsLeft className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setCurrentPage(p => Math.max(0, p - 1))} disabled={currentPage === 0}>
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  {pageNumbers.map(pg => (
                    <Button
                      key={pg}
                      size="sm"
                      variant={pg === currentPage ? "default" : "outline"}
                      className="h-7 w-7 p-0 text-xs"
                      onClick={() => setCurrentPage(pg)}
                    >
                      {pg + 1}
                    </Button>
                  ))}
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))} disabled={currentPage >= totalPages - 1}>
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setCurrentPage(totalPages - 1)} disabled={currentPage >= totalPages - 1}>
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

// Import missing libraries
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
