import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Phone, Search, Copy, FileSpreadsheet, FileText,
  Printer, Download, Plus, Trash2,
  Hash, Users, CheckCircle2, XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SmsNumber, SmsRange } from "@shared/schema";
import { motion } from "framer-motion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface AgentSmsNumberDetail extends SmsNumber {
  rangeName: string;
  rangePrefix: string;
  rangeCurrency: string;
  rangePayout: string;
  limitDay: number;
  limitWeek: number;
  clientName: string;
}

interface Client {
  id: string;
  username: string;
  name: string;
}

const RECORDS_OPTIONS = [10, 25, 50, 100];

export default function AgentSmsNumbers() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [selectedRange, setSelectedRange] = useState("all");
  const [selectedClient, setSelectedClient] = useState("all");
  const [recordsPerPage, setRecordsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const [showDownloadDialog, setShowDownloadDialog] = useState(false);
  const [downloadRangeId, setDownloadRangeId] = useState("");
  const [downloadCount, setDownloadCount] = useState("");
  const [addRangeId, setAddRangeId] = useState("");
  const [addClientId, setAddClientId] = useState("");
  const [addCount, setAddCount] = useState("1");
  const [addClientPayout, setAddClientPayout] = useState("");
  const [removeRangeId, setRemoveRangeId] = useState("");
  const [removeClientId, setRemoveClientId] = useState("");
  const [removeCount, setRemoveCount] = useState("1");

  const { data: numbers = [], isLoading } = useQuery<AgentSmsNumberDetail[]>({
    queryKey: ["/api/agent/sms-numbers"],
  });

  const { data: ranges = [] } = useQuery<SmsRange[]>({
    queryKey: ["/api/sms-ranges"],
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const res = await fetch("/api/clients", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch clients");
      return res.json();
    },
  });

  const addMutation = useMutation({
    mutationFn: async (data: { rangeId: string; clientId: string; count: number; clientPayout: string }) => {
      const res = await apiRequest("POST", "/api/agent/sms-numbers/add-to-client", data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Success", description: `${data.assigned} numbers added to client` });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/sms-numbers"] });
      setShowAddDialog(false);
      resetAddForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add numbers", variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (data: { rangeId: string; clientId: string; count: number }) => {
      const res = await apiRequest("POST", "/api/agent/sms-numbers/remove-from-client", data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Success", description: `${data.removed} numbers removed from client` });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/sms-numbers"] });
      setShowRemoveDialog(false);
      resetRemoveForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to remove numbers", variant: "destructive" });
    },
  });

  const resetAddForm = () => { setAddRangeId(""); setAddClientId(""); setAddCount("1"); setAddClientPayout(""); };
  const resetRemoveForm = () => { setRemoveRangeId(""); setRemoveClientId(""); setRemoveCount("1"); };

  const availableForAdd = useMemo(() =>
    addRangeId ? numbers.filter(n => n.rangeId === addRangeId && !n.clientId).length : 0,
    [numbers, addRangeId]);

  const availableForRemove = useMemo(() =>
    removeRangeId && removeClientId ? numbers.filter(n => n.rangeId === removeRangeId && n.clientId === removeClientId).length : 0,
    [numbers, removeRangeId, removeClientId]);

  // Auto-fill Client Payout when a range is selected
  useEffect(() => {
    if (addRangeId) {
      const sample = numbers.find(n => n.rangeId === addRangeId);
      if (sample && sample.agentPayout) {
        setAddClientPayout(sample.agentPayout);
      } else {
        setAddClientPayout("0.00");
      }
    } else {
      setAddClientPayout("");
    }
  }, [addRangeId, numbers]);

  const filteredNumbers = useMemo(() => {
    let result = numbers;
    if (selectedRange !== "all") result = result.filter(n => n.rangeId === selectedRange);
    if (selectedClient !== "all") result = result.filter(n => n.clientId === selectedClient);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(n =>
        n.number.toLowerCase().includes(q) ||
        n.rangeName.toLowerCase().includes(q) ||
        n.clientName.toLowerCase().includes(q)
      );
    }
    return result;
  }, [numbers, selectedRange, selectedClient, search]);

  const totalPages = Math.max(1, Math.ceil(filteredNumbers.length / recordsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNumbers = filteredNumbers.slice(
    (safePage - 1) * recordsPerPage,
    safePage * recordsPerPage
  );

  const assignedCount = numbers.filter(n => n.clientId).length;
  const freeCount = numbers.filter(n => !n.clientId).length;

  const allPageChecked = paginatedNumbers.length > 0 && paginatedNumbers.every(n => checkedIds.has(n.id));
  const somePageChecked = paginatedNumbers.some(n => checkedIds.has(n.id));

  const toggleCheckAll = () => {
    setCheckedIds(prev => {
      const next = new Set(prev);
      if (allPageChecked) paginatedNumbers.forEach(n => next.delete(n.id));
      else paginatedNumbers.forEach(n => next.add(n.id));
      return next;
    });
  };

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const buildPageNumbers = () => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("...");
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  const handleCopyNumber = (num: string) => {
    navigator.clipboard.writeText(num);
    toast({ title: "Copied", description: num });
  };

  const handleCopyAll = () => {
    const text = filteredNumbers.map(n => n.number).join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: `${filteredNumbers.length} numbers` });
  };

  const getExportData = () =>
    filteredNumbers.map((n, i) => ({
      "#": i + 1,
      Range: n.rangeName,
      Prefix: n.rangePrefix,
      Number: n.number,
      "My Payout": n.agentPayout || "0.00",
      Client: n.clientName || "-",
      "Client Payout": n.clientPayout || "0.00",
    }));

  const handleExportCSV = () => {
    const rows = getExportData();
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map(r => headers.map(h => `"${(r as any)[h]}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "sms_numbers.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const rows = getExportData();
    if (!rows.length) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS Numbers");
    XLSX.writeFile(wb, "sms_numbers.xlsx");
  };

  const handleExportPDF = () => {
    const rows = getExportData();
    if (!rows.length) return;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text("SMS Numbers", 14, 14);
    autoTable(doc, {
      head: [Object.keys(rows[0])],
      body: rows.map(r => Object.values(r).map(String)),
      startY: 20, styles: { fontSize: 8 },
    });
    doc.save("sms_numbers.pdf");
  };

  const uniqueRanges = useMemo(() => {
    const seen = new Set<string>();
    return numbers.filter(n => { if (!n.rangeId || seen.has(n.rangeId)) return false; seen.add(n.rangeId); return true; })
      .map(n => ({ id: n.rangeId!, name: n.rangeName }));
  }, [numbers]);

  const uniqueClients = useMemo(() => {
    const seen = new Set<string>();
    return numbers.filter(n => { if (!n.clientId || seen.has(n.clientId)) return false; seen.add(n.clientId); return true; })
      .map(n => ({ id: n.clientId!, name: n.clientName }));
  }, [numbers]);

  const getCurrencySymbol = (currency: string) => {
    switch (currency) { case "EUR": return "€"; case "GBP": return "£"; case "EGP": return "E£"; default: return "$"; }
  };

  const downloadAvailable = useMemo(() =>
    downloadRangeId ? numbers.filter(n => n.rangeId === downloadRangeId).length : 0,
    [numbers, downloadRangeId]);

  const handleDownloadTxt = () => {
    let pool = downloadRangeId ? numbers.filter(n => n.rangeId === downloadRangeId) : numbers;
    const count = parseInt(downloadCount) || pool.length;
    const selected = pool.slice(0, count);
    if (!selected.length) return;
    const txt = selected.map(n => n.number).join("\n");
    const blob = new Blob([txt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const rangeName = downloadRangeId ? (uniqueRanges.find(r => r.id === downloadRangeId)?.name || "range") : "all";
    a.download = `numbers_${rangeName}_${selected.length}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setShowDownloadDialog(false);
    setDownloadRangeId("");
    setDownloadCount("");
    toast({ title: "Downloaded", description: `${selected.length} numbers exported as TXT` });
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20 shrink-0">
                <Phone className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight" data-testid="text-page-title">SMS Numbers</h1>
                <p className="text-xs text-muted-foreground">{numbers.length} total numbers in your account</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 rounded-xl shadow-sm border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-900/20 text-xs"
                onClick={() => { setDownloadRangeId(""); setDownloadCount(""); setShowDownloadDialog(true); }}
                data-testid="button-download-txt"
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download </span>TXT
              </Button>
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 rounded-xl shadow-sm shadow-emerald-900/20 text-xs"
                onClick={() => { resetAddForm(); setShowAddDialog(true); }}
                data-testid="button-add-numbers"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add </span>Numbers
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5 rounded-xl shadow-sm text-xs"
                onClick={() => { resetRemoveForm(); setShowRemoveDialog(true); }}
                data-testid="button-remove-numbers"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { label: "Total", value: numbers.length, icon: Hash, color: "blue", bg: "from-blue-600 to-blue-400", border: "border-blue-200/60 dark:border-blue-800/40", glow: "rgba(59,130,246,0.2)", text: "text-blue-500" },
            { label: "Assigned", value: assignedCount, icon: Users, color: "emerald", bg: "from-emerald-600 to-emerald-400", border: "border-emerald-200/60 dark:border-emerald-800/40", glow: "rgba(16,185,129,0.2)", text: "text-emerald-500" },
            { label: "Available", value: freeCount, icon: CheckCircle2, color: "amber", bg: "from-amber-600 to-amber-400", border: "border-amber-200/60 dark:border-amber-800/40", glow: "rgba(245,158,11,0.2)", text: "text-amber-500" },
          ].map((card, i) => (
            <motion.div key={card.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <div
                className={cn("relative overflow-hidden rounded-2xl border p-4", card.border)}
                style={{ boxShadow: `0 4px 18px -4px ${card.glow}` }}
              >
                <div className={cn("absolute inset-0 bg-gradient-to-br opacity-[0.07]", card.bg)} />
                <div className={cn("absolute -top-4 -right-4 w-20 h-20 rounded-full blur-2xl opacity-15 bg-gradient-to-br", card.bg)} />
                <div className="relative flex items-center gap-3">
                  <div className={cn("p-2 rounded-xl bg-gradient-to-br", card.bg)}>
                    <card.icon className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <p className="text-[0.65rem] font-bold uppercase tracking-widest text-muted-foreground">{card.label}</p>
                    {isLoading ? (
                      <Skeleton className="h-6 w-10 mt-0.5 rounded" />
                    ) : (
                      <p className={cn("text-xl font-black leading-tight", card.text)}>{card.value.toLocaleString()}</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Main Table Card */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.08)" }}>
            <CardHeader className="px-5 pt-5 pb-4 border-b border-border/40">
              {/* Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Range</label>
                  <SearchableSelect
                    options={uniqueRanges.map(r => ({ value: r.id, label: r.name }))}
                    value={selectedRange === "all" ? "" : selectedRange}
                    onValueChange={v => { setSelectedRange(v || "all"); setCurrentPage(1); }}
                    placeholder="All Ranges"
                    allLabel="All Ranges"
                    searchPlaceholder="Search ranges..."
                    data-testid="select-range-filter"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Client</label>
                  <SearchableSelect
                    options={clients.map(c => ({ value: c.id, label: c.name || c.username }))}
                    value={selectedClient === "all" ? "" : selectedClient}
                    onValueChange={v => { setSelectedClient(v || "all"); setCurrentPage(1); }}
                    placeholder="All Clients"
                    allLabel="All Clients"
                    searchPlaceholder="Search clients..."
                    data-testid="select-client-filter"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Search</label>
                  <div className="relative">
                    <Search className="absolute top-1/2 -translate-y-1/2 left-3 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Number, range or client..."
                      value={search}
                      onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                      className="pl-9 h-9 rounded-lg w-full"
                      data-testid="input-search"
                    />
                  </div>
                </div>
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap gap-2 items-center justify-between pt-3 mt-1 border-t border-border/20">
                {/* Show records */}
                <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-1.5 border border-border/40">
                  <span className="text-xs text-muted-foreground font-medium">Show</span>
                  <Select
                    value={String(recordsPerPage)}
                    onValueChange={v => { setRecordsPerPage(Number(v)); setCurrentPage(1); }}
                  >
                    <SelectTrigger className="h-7 w-[60px] border-0 bg-transparent shadow-none p-0 pl-1 text-sm font-bold text-foreground focus:ring-0" data-testid="select-records">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RECORDS_OPTIONS.map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <span className="text-xs text-muted-foreground font-medium hidden sm:inline">records</span>
                </div>

                {/* Export buttons */}
                <div className="flex gap-1.5 flex-wrap">
                  <Button variant="outline" size="sm" onClick={handleCopyAll} className="h-8 rounded-lg text-xs gap-1" data-testid="button-copy">
                    <Copy className="h-3 w-3" /><span className="hidden sm:inline"> Copy</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportCSV} className="h-8 rounded-lg text-xs gap-1" data-testid="button-csv">
                    <FileText className="h-3 w-3" /> CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportExcel} className="h-8 rounded-lg text-xs gap-1" data-testid="button-excel">
                    <FileSpreadsheet className="h-3 w-3" /><span className="hidden sm:inline"> Excel</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportPDF} className="h-8 rounded-lg text-xs gap-1" data-testid="button-pdf">
                    <Download className="h-3 w-3" /> PDF
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => window.print()} className="h-8 rounded-lg text-xs gap-1 hidden sm:flex" data-testid="button-print">
                    <Printer className="h-3 w-3" /> Print
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-5 space-y-2">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}
                </div>
              ) : (
                <div className="w-full">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b-2 border-border/50 bg-muted/20">
                        <th style={{ width: "34px" }} className="px-2 py-2.5 text-center align-middle">
                          <input
                            type="checkbox"
                            checked={allPageChecked}
                            ref={el => { if (el) el.indeterminate = somePageChecked && !allPageChecked; }}
                            onChange={toggleCheckAll}
                            className="h-4 w-4 rounded border-border cursor-pointer accent-primary"
                            data-testid="checkbox-select-all"
                          />
                        </th>
                        <th style={{ width: "22%" }} className="text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Number</th>
                        <th style={{ width: "30%" }} className="text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Range</th>
                        <th style={{ width: "24%" }} className="text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Client</th>
                        <th style={{ width: "14%" }} className="text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Payout</th>
                        <th style={{ width: "80px" }} className="hidden md:table-cell text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Prefix</th>
                        <th style={{ width: "90px" }} className="hidden md:table-cell text-left text-[11px] font-bold text-muted-foreground px-2 py-2.5 align-middle">Cl. Payout</th>
                        <th style={{ width: "40px" }} className="hidden md:table-cell text-center text-[11px] font-bold text-muted-foreground px-1 py-2.5 align-middle">Copy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedNumbers.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-center py-16 text-muted-foreground">
                            <Phone className="h-10 w-10 mx-auto mb-3 opacity-10" />
                            <p className="font-semibold text-sm">No numbers found</p>
                            <p className="text-xs mt-1 opacity-60">Try adjusting your filters</p>
                          </td>
                        </tr>
                      ) : (
                        paginatedNumbers.map((num) => {
                          const currencySymbol = getCurrencySymbol(num.rangeCurrency);
                          const myPayout = num.agentPayout || "0.00";
                          const isAssigned = !!num.clientId;
                          const isChecked = checkedIds.has(num.id);

                          return (
                            <tr
                              key={num.id}
                              data-testid={`row-number-${num.id}`}
                              className={cn(
                                "border-b border-border/20 hover:bg-muted/30 transition-colors group",
                                isChecked && "bg-primary/5"
                              )}
                            >
                              {/* Checkbox */}
                              <td className="px-2 py-2 text-center align-top pt-3">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleCheck(num.id)}
                                  className="h-4 w-4 rounded border-border cursor-pointer accent-primary"
                                  data-testid={`checkbox-${num.id}`}
                                />
                              </td>
                              {/* Number */}
                              <td className="px-2 py-2 align-top">
                                <span className="font-mono font-semibold text-xs text-foreground break-all leading-snug">{num.number}</span>
                              </td>
                              {/* Range name */}
                              <td className="px-2 py-2 align-top">
                                <span className="text-xs text-foreground leading-snug">{num.rangeName}</span>
                              </td>
                              {/* Client */}
                              <td className="px-2 py-2 align-top">
                                {isAssigned ? (
                                  <span className="text-xs text-foreground leading-snug">{num.clientName}</span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>
                              {/* My Payout */}
                              <td className="px-2 py-2 align-top">
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 break-all">{currencySymbol}{myPayout}</span>
                              </td>
                              {/* Prefix – desktop only */}
                              <td className="hidden md:table-cell px-2 py-2 align-top">
                                <span className="text-xs text-muted-foreground font-mono">{num.rangePrefix || "—"}</span>
                              </td>
                              {/* Client Payout – desktop only */}
                              <td className="hidden md:table-cell px-2 py-2 align-top">
                                {num.clientPayout && num.clientPayout !== "0.00" ? (
                                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{currencySymbol}{num.clientPayout}</span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>
                              {/* Copy – desktop only */}
                              <td className="hidden md:table-cell px-1 py-2 text-center align-top">
                                <button
                                  className="h-7 w-7 rounded-lg inline-flex items-center justify-center opacity-40 group-hover:opacity-100 active:opacity-100 transition-opacity hover:bg-primary/10 hover:text-primary text-muted-foreground"
                                  onClick={() => handleCopyNumber(num.number)}
                                  data-testid={`button-copy-${num.id}`}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {!isLoading && (
                <div className="px-3 sm:px-4 py-3 border-t border-border/30 bg-muted/5">
                  {/* Showing info + selected count */}
                  <p className="text-xs text-muted-foreground mb-2.5">
                    {filteredNumbers.length > 0 ? (
                      <>
                        Showing{" "}
                        <span className="font-semibold text-foreground">{(safePage - 1) * recordsPerPage + 1}</span>{" "}
                        to{" "}
                        <span className="font-semibold text-foreground">{Math.min(safePage * recordsPerPage, filteredNumbers.length)}</span>{" "}
                        of{" "}
                        <span className="font-semibold text-foreground">{filteredNumbers.length.toLocaleString()}</span>{" "}
                        entries
                        {checkedIds.size > 0 && (
                          <span className="ml-2 text-primary font-semibold">({checkedIds.size} selected)</span>
                        )}
                      </>
                    ) : (
                      <span>No entries found</span>
                    )}
                  </p>
                  {/* Page buttons */}
                  {filteredNumbers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {/* Previous */}
                      <button
                        onClick={() => setCurrentPage(1)}
                        disabled={safePage === 1}
                        className="h-7 px-2 text-xs rounded border border-border bg-background hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors"
                        data-testid="button-first-page"
                      >
                        First
                      </button>
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={safePage === 1}
                        className="h-7 px-2 text-xs rounded border border-border bg-background hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors"
                        data-testid="button-prev-page"
                      >
                        Previous
                      </button>
                      {/* Page numbers */}
                      {buildPageNumbers().map((pg, i) =>
                        pg === "..." ? (
                          <span key={`ellipsis-${i}`} className="h-7 px-1 text-xs flex items-center text-muted-foreground">...</span>
                        ) : (
                          <button
                            key={pg}
                            onClick={() => setCurrentPage(pg as number)}
                            className={cn(
                              "h-7 min-w-[28px] px-1.5 text-xs rounded border font-medium transition-colors",
                              pg === safePage
                                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                : "border-border bg-background hover:bg-muted text-foreground"
                            )}
                            data-testid={`button-page-${pg}`}
                          >
                            {pg}
                          </button>
                        )
                      )}
                      {/* Next / Last */}
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={safePage === totalPages}
                        className="h-7 px-2 text-xs rounded border border-border bg-background hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors"
                        data-testid="button-next-page"
                      >
                        Next
                      </button>
                      <button
                        onClick={() => setCurrentPage(totalPages)}
                        disabled={safePage === totalPages}
                        className="h-7 px-2 text-xs rounded border border-border bg-background hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors"
                        data-testid="button-last-page"
                      >
                        Last
                      </button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Download TXT Dialog */}
      <Dialog open={showDownloadDialog} onOpenChange={setShowDownloadDialog}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-blue-600 text-white p-1.5 rounded-lg">
                <FileText className="h-4 w-4" />
              </div>
              Download Numbers as TXT
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Range</Label>
              <Select value={downloadRangeId} onValueChange={setDownloadRangeId}>
                <SelectTrigger className="rounded-lg" data-testid="download-select-range">
                  <SelectValue placeholder="All ranges..." />
                </SelectTrigger>
                <SelectContent>
                  {uniqueRanges.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {downloadRangeId && (
                <p className="text-xs text-muted-foreground pl-1">
                  Available in range: <span className="font-bold text-blue-500">{downloadAvailable}</span> numbers
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Number Count <span className="text-muted-foreground font-normal lowercase">(leave empty for all)</span>
              </Label>
              <Input
                type="number"
                min="1"
                max={downloadRangeId ? downloadAvailable : numbers.length}
                value={downloadCount}
                onChange={e => setDownloadCount(e.target.value)}
                placeholder={`All (${downloadRangeId ? downloadAvailable : numbers.length})`}
                className="rounded-lg"
                data-testid="download-input-count"
              />
            </div>
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50">
              <p className="text-xs text-blue-700 dark:text-blue-400">
                Will download <span className="font-bold">
                  {downloadCount
                    ? Math.min(parseInt(downloadCount) || 0, downloadRangeId ? downloadAvailable : numbers.length)
                    : downloadRangeId ? downloadAvailable : numbers.length}
                </span> numbers as a plain text file (one number per line).
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setShowDownloadDialog(false)}>Cancel</Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg gap-1.5"
              onClick={handleDownloadTxt}
              data-testid="button-confirm-download-txt"
            >
              <Download className="h-4 w-4" />
              Download TXT
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Numbers Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-emerald-600 text-white p-1.5 rounded-lg">
                <Plus className="h-4 w-4" />
              </div>
              Add Numbers to Client
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Range</Label>
              <SearchableSelect
                options={uniqueRanges.map(r => ({ value: r.id, label: r.name }))}
                value={addRangeId}
                onValueChange={setAddRangeId}
                placeholder="Choose range..."
                allLabel="Choose range..."
                searchPlaceholder="Search ranges..."
                contentWidth="w-[340px]"
                data-testid="add-select-range"
              />
              {addRangeId && (
                <p className={cn("text-xs pl-1", availableForAdd === 0 ? "text-red-500 font-semibold" : "text-muted-foreground")}>
                  Available: <span className={cn("font-bold", availableForAdd === 0 ? "text-red-500" : "text-emerald-500")}>{availableForAdd}</span> numbers
                  {availableForAdd === 0 && " — No available numbers in this range"}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Client</Label>
              <SearchableSelect
                options={clients.map(c => ({ value: c.id, label: c.name || c.username }))}
                value={addClientId}
                onValueChange={setAddClientId}
                placeholder="Choose client..."
                allLabel="Choose client..."
                searchPlaceholder="Search clients..."
                contentWidth="w-[340px]"
                data-testid="add-select-client"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Number Count</Label>
              <Input type="number" min="1" max={availableForAdd || 999} value={addCount}
                onChange={e => setAddCount(e.target.value)} className="rounded-lg" data-testid="add-input-count" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Client Payout</Label>
              <Input type="text" placeholder="0.00" value={addClientPayout}
                onChange={e => setAddClientPayout(e.target.value)} className="rounded-lg" data-testid="add-input-client-payout" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
              onClick={() => addMutation.mutate({ rangeId: addRangeId, clientId: addClientId, count: parseInt(addCount), clientPayout: addClientPayout })}
              disabled={!addRangeId || !addClientId || addMutation.isPending || availableForAdd === 0 || parseInt(addCount) > availableForAdd}
              data-testid="button-confirm-add"
            >
              {addMutation.isPending ? "Adding..." : availableForAdd === 0 ? "No Numbers Available" : parseInt(addCount) > availableForAdd ? `Only ${availableForAdd} available` : "Add Numbers"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Numbers Dialog */}
      <Dialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-red-600 text-white p-1.5 rounded-lg">
                <Trash2 className="h-4 w-4" />
              </div>
              Remove Numbers from Client
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Range</Label>
              <SearchableSelect
                options={uniqueRanges.map(r => ({ value: r.id, label: r.name }))}
                value={removeRangeId}
                onValueChange={setRemoveRangeId}
                placeholder="Choose range..."
                allLabel="Choose range..."
                searchPlaceholder="Search ranges..."
                contentWidth="w-[340px]"
                data-testid="remove-select-range"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Client</Label>
              <SearchableSelect
                options={clients.map(c => ({ value: c.id, label: c.name || c.username }))}
                value={removeClientId}
                onValueChange={setRemoveClientId}
                placeholder="Choose client..."
                allLabel="Choose client..."
                searchPlaceholder="Search clients..."
                contentWidth="w-[340px]"
                data-testid="remove-select-client"
              />
              {removeRangeId && removeClientId && (
                <p className={cn("text-xs pl-1", availableForRemove === 0 ? "text-red-500 font-semibold" : "text-muted-foreground")}>
                  Assigned: <span className={cn("font-bold", availableForRemove > 0 ? "text-red-500" : "text-orange-500")}>{availableForRemove}</span> numbers
                  {availableForRemove === 0 && " — No numbers assigned to this client in this range"}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Number Count</Label>
              <Input type="number" min="1" max={availableForRemove || 999} value={removeCount}
                onChange={e => setRemoveCount(e.target.value)} className="rounded-lg" data-testid="remove-input-count" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setShowRemoveDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              className="rounded-lg"
              onClick={() => removeMutation.mutate({ rangeId: removeRangeId, clientId: removeClientId, count: parseInt(removeCount) })}
              disabled={!removeRangeId || !removeClientId || removeMutation.isPending || availableForRemove === 0 || parseInt(removeCount) > availableForRemove}
              data-testid="button-confirm-remove"
            >
              {removeMutation.isPending ? "Removing..." : availableForRemove === 0 ? "No Numbers to Remove" : parseInt(removeCount) > availableForRemove ? `Only ${availableForRemove} available` : "Remove Numbers"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
