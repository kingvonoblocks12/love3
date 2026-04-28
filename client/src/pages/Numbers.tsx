// @ts-nocheck
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Search, ChevronRight, ChevronLeft, ChevronsLeft, ChevronsRight,
  Copy, Printer, Loader2,
  Check, Share2, FileDown, Phone,
} from "lucide-react";
import type { SmsRange, SmsNumber } from "@shared/schema";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface SmsNumberWithDetails extends SmsNumber {
  rangeName: string;
  rangePayout: string;
  rangePrefix?: string;
  agent?: { id: string; username: string; firstName: string | null } | null;
  client?: { id: string; username: string; firstName: string | null } | null;
  agentPayout?: string;
}

interface UserOption {
  id: string;
  username: string;
  firstName: string | null;
  secondName: string | null;
  email: string;
}

export default function NumbersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin" || user?.role === "tester";

  const [filterRange, setFilterRange] = useState<string>("");
  const [filterClient, setFilterClient] = useState<string>("");
  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(new Set());
  const [allocateDialogOpen, setAllocateDialogOpen] = useState(false);
  const [allocateNumberId, setAllocateNumberId] = useState<string | null>(null);
  const [allocateAgentId, setAllocateAgentId] = useState("");
  const [allocatePayout, setAllocatePayout] = useState("");
  const [assignAllDialogOpen, setAssignAllDialogOpen] = useState(false);
  const [assignAllAgentId, setAssignAllAgentId] = useState("");
  const [assignAllPayout, setAssignAllPayout] = useState("");
  const [sortColumn, setSortColumn] = useState<string>("range");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const { data: smsRanges, isLoading: rangesLoading } = useQuery<SmsRange[]>({
    queryKey: ["/api/sms-ranges"],
  });

  const { data: smsNumbers, isLoading: numbersLoading } = useQuery<SmsNumberWithDetails[]>({
    queryKey: [`/api/sms-numbers?adminId=${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: usersWithNumbers = [] } = useQuery<UserOption[]>({
    queryKey: [`/api/users-with-ranges?adminId=${user?.id}`],
    enabled: !!user?.id,
  });

  const assignAgentNumbersMutation = useMutation({
    mutationFn: async ({ numberIds, agentId, payout }: { numberIds: string[]; agentId: string; payout: string }) => {
      const response = await apiRequest("POST", "/api/sms-numbers/assign-agent", { numberIds, agentId, payout });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-ranges?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      toast({ title: "Success", description: "Numbers assigned successfully" });
      setSelectedNumbers(new Set());
      setAssignAllDialogOpen(false);
      setAllocateDialogOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to assign numbers", variant: "destructive" });
    },
  });

  // ✅ دالة unassign المعدلة - تستخدم نفس API مع agentId = ""
  const unassignNumbersMutation = useMutation({
    mutationFn: async (numberIds: string[]) => {
      const response = await apiRequest("POST", "/api/sms-numbers/assign-agent", { 
        numberIds, 
        agentId: "", // سلسلة فارغة تعني إلغاء التعيين
        payout: "0.00" 
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-ranges?adminId=${user?.id}`] });
      toast({ title: "Success", description: "Numbers unassigned successfully" });
      setSelectedNumbers(new Set());
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to unassign numbers", variant: "destructive" });
    },
  });

  const getRangeInfo = (rangeId: string | null) => {
    if (!rangeId) return { name: "-", payout: "0.000", agentPayout: "0.000", prefix: "-", limits: "-", currency: "USD" };
    const range = smsRanges?.find((r) => r.id === rangeId);
    if (!range) return { name: "-", payout: "0.000", agentPayout: "0.000", prefix: "-", limits: "-", currency: "USD" };
    
    const dayLimit = range.maxSmsLimitDay || 0;
    const weekLimit = range.maxSmsLimitWeek || 0;
    const limitsStr = dayLimit > 0 || weekLimit > 0
      ? `${dayLimit}/${weekLimit}`
      : "-";
    
    return {
      name: range.name,
      payout: range.payout || "0.000",
      agentPayout: (range as any).agentPayout || "0.000",
      prefix: range.prefix || "-",
      limits: limitsStr,
      currency: (range as any).currency || "USD",
    };
  };

  const filteredNumbers = useMemo(() => {
    let result = smsNumbers || [];
    if (filterRange) {
      result = result.filter((num) => num.rangeId === filterRange);
    }
    if (filterClient) {
      result = result.filter((num) => num.userId === filterClient);
    }
    if (searchText) {
      const s = searchText.toLowerCase();
      result = result.filter((num) => {
        const ri = getRangeInfo(num.rangeId);
        return (
          num.number?.toLowerCase().includes(s) ||
          ri.name.toLowerCase().includes(s) ||
          ri.prefix.toLowerCase().includes(s) ||
          (num.agent?.username || "").toLowerCase().includes(s)
        );
      });
    }
    return result;
  }, [smsNumbers, filterRange, filterClient, searchText, smsRanges]);

  const sortedNumbers = useMemo(() => {
    const sorted = [...filteredNumbers];
    sorted.sort((a, b) => {
      let valA = "";
      let valB = "";
      switch (sortColumn) {
        case "range":
          valA = getRangeInfo(a.rangeId).name;
          valB = getRangeInfo(b.rangeId).name;
          break;
        case "prefix":
          valA = getRangeInfo(a.rangeId).prefix;
          valB = getRangeInfo(b.rangeId).prefix;
          break;
        case "number":
          valA = a.number;
          valB = b.number;
          break;
        case "myPayout":
          valA = getRangeInfo(a.rangeId).payout;
          valB = getRangeInfo(b.rangeId).payout;
          break;
        case "agentPayout":
          valA = a.agentPayout || getRangeInfo(a.rangeId).agentPayout || "0.00";
          valB = b.agentPayout || getRangeInfo(b.rangeId).agentPayout || "0.00";
          break;
        case "client":
          valA = a.agent?.username || a.agent?.firstName || "";
          valB = b.agent?.username || b.agent?.firstName || "";
          break;
        default:
          return 0;
      }
      const cmp = valA.localeCompare(valB, undefined, { numeric: true });
      return sortDirection === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [filteredNumbers, sortColumn, sortDirection, smsRanges]);

  const totalPages = Math.max(1, Math.ceil(sortedNumbers.length / itemsPerPage));
  const paginatedNumbers = sortedNumbers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const startRecord = sortedNumbers.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endRecord = Math.min(currentPage * itemsPerPage, sortedNumbers.length);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
    setCurrentPage(1);
  };

  const toggleNumber = (id: string) => {
    setSelectedNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllNumbers = () => {
    if (selectedNumbers.size === paginatedNumbers.length) {
      setSelectedNumbers(new Set());
    } else {
      setSelectedNumbers(new Set(paginatedNumbers.map((n) => n.id)));
    }
  };

  const handleAllocate = (numberId: string) => {
    const num = smsNumbers?.find((n) => n.id === numberId);
    setAllocateNumberId(numberId);
    setAllocatePayout(num?.agentPayout || num?.payout || "0.00");
    setAllocateAgentId(num?.userId || "");
    setAllocateDialogOpen(true);
  };

  const handleAssignAll = () => {
    if (selectedNumbers.size === 0) {
      toast({ title: "Warning", description: "You haven't selected anything", variant: "destructive" });
      return;
    }
    setAssignAllAgentId("");
    setAssignAllPayout("");
    setAssignAllDialogOpen(true);
  };

  // ✅ دالة handleUnassignAll المعدلة
  const handleUnassignAll = () => {
    if (selectedNumbers.size === 0) {
      toast({ title: "Warning", description: "You haven't selected anything", variant: "destructive" });
      return;
    }
    if (confirm("Are you sure you want to un-assign all selected numbers?")) {
      unassignNumbersMutation.mutate(Array.from(selectedNumbers));
    }
  };

  const getExportData = () => {
    return sortedNumbers.map((num) => {
      const rangeInfo = getRangeInfo(num.rangeId);
      const clientName = num.agent ? (num.agent.firstName || num.agent.username) : "-";
      return {
        range: rangeInfo.name,
        prefix: rangeInfo.prefix,
        number: num.number,
        currency: rangeInfo.currency,
        myPayout: rangeInfo.payout,
        agentPayout: num.agentPayout || rangeInfo.agentPayout || "0.000",
        client: clientName,
        limits: rangeInfo.limits,
      };
    });
  };

  const handleCopy = () => {
    const data = getExportData();
    const header = "Range\tPrefix\tTest Number\tCurrency\tMy Payout\tAgent Payout\tClient\tLimits\n";
    const text = data.map((row) => `${row.range}\t${row.prefix}\t${row.number}\t${row.currency}\t${row.myPayout}\t${row.agentPayout}\t${row.client}\t${row.limits}`).join("\n");
    navigator.clipboard.writeText(header + text);
    toast({ title: "Copied", description: "Data copied to clipboard" });
  };

  const handleCSV = () => {
    const data = getExportData();
    const header = "Range,Prefix,Test Number,Currency,My Payout,Agent Payout,Client,Limits\n";
    const csv = data.map((row) => `"${row.range}","${row.prefix}","${row.number}","${row.currency}","${row.myPayout}","${row.agentPayout}","${row.client}","${row.limits}"`).join("\n");
    const blob = new Blob([header + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "sms_ratecard.csv";
    link.click();
    toast({ title: "Exported", description: "CSV file downloaded" });
  };

  const handleExcel = () => {
    const data = getExportData();
    const ws = XLSX.utils.json_to_sheet(data.map((row) => ({
      Range: row.range, 
      Prefix: row.prefix, 
      "Test Number": row.number,
      Currency: row.currency, 
      "My Payout": row.myPayout, 
      "Agent Payout": row.agentPayout,
      Client: row.client, 
      Limits: row.limits,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS RateCard");
    XLSX.writeFile(wb, "sms_ratecard.xlsx");
    toast({ title: "Exported", description: "Excel file downloaded" });
  };

  const handlePDF = () => {
    const data = getExportData();
    const doc = new jsPDF();
    doc.text("SMS RateCard", 14, 15);
    autoTable(doc, {
      head: [["Range", "Prefix", "Test Number", "Currency", "My Payout", "Agent Payout", "Client", "Limits"]],
      body: data.map((row) => [row.range, row.prefix, row.number, row.currency, row.myPayout, row.agentPayout, row.client, row.limits]),
      startY: 20,
    });
    doc.save("sms_ratecard.pdf");
    toast({ title: "Exported", description: "PDF file downloaded" });
  };

  const handlePrint = () => {
    const data = getExportData();
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(`<html><head><title>SMS RateCard</title>
        <style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#d97706;color:white}tr:nth-child(even){background-color:#f9f9f9}h1{color:#333;font-size:18px}</style>
        </head><body><h1>SMS RateCard</h1><table>
        <thead><tr><th>Range</th><th>Prefix</th><th>Test Number</th><th>Currency</th><th>My Payout</th><th>Agent Payout</th><th>Client</th><th>Limits</th></tr></thead>
        <tbody>${data.map((row) => `<tr><td>${row.range}</td><td>${row.prefix}</td><td>${row.number}</td><td>${row.currency}</td><td>${row.myPayout}</td><td>${row.agentPayout}</td><td>${row.client}</td><td>${row.limits}</td></tr>`).join("")}</tbody>
        </table></body></html>`);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handleExportRateCard = () => {
    handleCSV();
  };

  const SortableHead = ({ col, children, className, rowSpan }: { col: string; children: React.ReactNode; className?: string; rowSpan?: number }) => (
    <TableHead
      className={cn("text-xs font-semibold cursor-pointer select-none hover:bg-muted/60 transition-colors whitespace-nowrap", className)}
      onClick={() => handleSort(col)}
      rowSpan={rowSpan}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortColumn === col && (
          <span className="text-[10px] opacity-70">{sortDirection === "asc" ? "▲" : "▼"}</span>
        )}
      </div>
    </TableHead>
  );

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [currentPage, totalPages]);

  return (
    <MainLayout>
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Phone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">SMS RateCard</h1>
              <p className="text-xs text-muted-foreground">All SMS numbers &amp; payout rates</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportRateCard}
              className="gap-1.5 h-8 rounded-lg text-xs"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export
            </Button>
            {isAdmin && (
              <>
                <Button
                  size="sm"
                  className="gap-1.5 h-8 rounded-lg text-xs bg-primary/90 hover:bg-primary text-white"
                  onClick={handleAssignAll}
                  title="Assign All Selected"
                >
                  <Check className="h-3.5 w-3.5" />
                  Assign
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="gap-1.5 h-8 rounded-lg text-xs"
                  onClick={handleUnassignAll}
                  title="Un-Assign All Selected"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Unassign
                </Button>
              </>
            )}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-0 border-b border-border/40">
              <CardTitle className="text-sm font-semibold mb-3">Filter &amp; Search</CardTitle>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-3">
                <Select value={filterRange || undefined} onValueChange={(v) => { setFilterRange(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select Range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Ranges</SelectItem>
                    {(smsRanges || []).map((range) => (
                      <SelectItem key={range.id} value={range.id}>{range.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filterClient || undefined} onValueChange={(v) => { setFilterClient(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select Client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Clients</SelectItem>
                    {usersWithNumbers.map((u: any) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.username || u.firstName || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  variant="destructive"
                  className="h-9 text-xs"
                  onClick={() => { setFilterRange(""); setFilterClient(""); setSearchText(""); setCurrentPage(1); }}
                >
                  Reset Filters
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">Show Records:</span>
                  <Select value={String(itemsPerPage)} onValueChange={(v) => { setItemsPerPage(Number(v)); setCurrentPage(1); }}>
                    <SelectTrigger className="w-[70px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 25, 50, 100, 500].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                      ))}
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
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={searchText}
                    onChange={(e) => { setSearchText(e.target.value); setCurrentPage(1); }}
                    className="pl-7 w-[180px] text-xs h-8"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      {isAdmin && (
                        <TableHead className="w-10" rowSpan={2}>
                          <Checkbox
                            checked={paginatedNumbers.length > 0 && selectedNumbers.size === paginatedNumbers.length}
                            onCheckedChange={toggleAllNumbers}
                          />
                        </TableHead>
                      )}
                      <SortableHead col="range" rowSpan={2}>Range</SortableHead>
                      <SortableHead col="prefix" rowSpan={2}>Prefix</SortableHead>
                      <SortableHead col="number" rowSpan={2}>Test Number</SortableHead>
                      <TableHead className="text-xs font-semibold whitespace-nowrap" rowSpan={2}>Currency</TableHead>
                      <TableHead className="text-xs font-semibold text-center border-l" colSpan={2}>Payouts</TableHead>
                      {isAdmin && (
                        <>
                          <SortableHead col="client" rowSpan={2} className="border-l">Client</SortableHead>
                          <TableHead className="text-xs font-semibold whitespace-nowrap" rowSpan={2}>Limits</TableHead>
                          <TableHead className="text-xs font-semibold whitespace-nowrap" rowSpan={2}>Action</TableHead>
                        </>
                      )}
                    </TableRow>
                    <TableRow className="bg-muted/30">
                      <TableHead className="text-xs font-semibold text-center border-l">My Payout</TableHead>
                      <TableHead className="text-xs font-semibold text-center">Agent Payout</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {numbersLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          {isAdmin && <TableCell><Skeleton className="h-4 w-4" /></TableCell>}
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                          {isAdmin && (
                            <>
                              <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                              <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                              <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                            </>
                          )}
                        </TableRow>
                      ))
                    ) : paginatedNumbers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={isAdmin ? 10 : 6} className="text-center py-10 text-muted-foreground text-sm">
                          No data available in table
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedNumbers.map((number, idx) => {
                        const rangeInfo = getRangeInfo(number.rangeId);
                        const clientName = number.agent ? (number.agent.firstName || number.agent.username) : "";
                        const agentPayoutValue = number.agentPayout || rangeInfo.agentPayout || "0.000";
                        
                        return (
                          <TableRow
                            key={number.id}
                            className={cn(
                              idx % 2 === 0 ? "bg-background" : "bg-muted/10",
                              selectedNumbers.has(number.id) && "bg-primary/5"
                            )}
                          >
                            {isAdmin && (
                              <TableCell>
                                <Checkbox
                                  checked={selectedNumbers.has(number.id)}
                                  onCheckedChange={() => toggleNumber(number.id)}
                                />
                              </TableCell>
                            )}
                            <TableCell className="text-xs whitespace-nowrap font-medium">{rangeInfo.name}</TableCell>
                            <TableCell className="text-xs whitespace-nowrap font-mono">
                              <Badge variant="outline" className="font-mono text-[10px]">{rangeInfo.prefix}</Badge>
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap font-mono">{number.number}</TableCell>
                            <TableCell className="text-xs whitespace-nowrap">{rangeInfo.currency}</TableCell>
                            <TableCell className="text-xs whitespace-nowrap font-mono text-center text-green-600 dark:text-green-400 border-l">
                              {rangeInfo.payout}
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap font-mono text-center text-amber-600 dark:text-amber-400">
                              {agentPayoutValue}
                            </TableCell>
                            {isAdmin && (
                              <>
                                <TableCell className="text-xs whitespace-nowrap border-l">
                                  {clientName ? (
                                    <Badge variant="secondary" className="text-[10px]">{clientName}</Badge>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                                  {rangeInfo.limits}
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-[11px] text-primary hover:text-primary/80 px-2"
                                    onClick={() => handleAllocate(number.id)}
                                  >
                                    Allocate
                                  </Button>
                                </TableCell>
                              </>
                            )}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 border-t">
                <p className="text-xs text-muted-foreground">
                  Showing {startRecord} to {endRecord} of {sortedNumbers.length} entries
                </p>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm" variant="outline" className="h-7 px-2 text-[11px]"
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                    >
                      <ChevronsLeft className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm" variant="outline" className="h-7 px-2 text-[11px]"
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </Button>
                    {pageNumbers.map(pg => (
                      <Button
                        key={pg}
                        size="sm"
                        variant={pg === currentPage ? "default" : "outline"}
                        className={cn("h-7 w-7 p-0 text-[11px]", pg === currentPage && "pointer-events-none")}
                        onClick={() => setCurrentPage(pg)}
                      >
                        {pg}
                      </Button>
                    ))}
                    <Button
                      size="sm" variant="outline" className="h-7 px-2 text-[11px]"
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                    >
                      <ChevronRight className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm" variant="outline" className="h-7 px-2 text-[11px]"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage >= totalPages}
                    >
                      <ChevronsRight className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <Dialog open={allocateDialogOpen} onOpenChange={setAllocateDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Allocate SMS Number</DialogTitle>
              <DialogDescription>Assign this number to a client with a custom payout.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Select Client</Label>
                <Select value={allocateAgentId} onValueChange={setAllocateAgentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose Client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Unassign --</SelectItem>
                    {usersWithNumbers.map((u: any) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.username || u.firstName || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Agent Payout ($)</Label>
                <Input
                  type="text"
                  value={allocatePayout}
                  onChange={(e) => setAllocatePayout(e.target.value)}
                  placeholder="0.000"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setAllocateDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (allocateNumberId) {
                    assignAgentNumbersMutation.mutate({
                      numberIds: [allocateNumberId],
                      agentId: allocateAgentId === "__none__" ? "" : allocateAgentId,
                      payout: allocatePayout,
                    });
                  }
                }}
                disabled={assignAgentNumbersMutation.isPending}
              >
                {assignAgentNumbersMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={assignAllDialogOpen} onOpenChange={setAssignAllDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Assign Selected Numbers ({selectedNumbers.size})</DialogTitle>
              <DialogDescription>Assign all selected numbers to a client with custom agent payout.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Select Client</Label>
                <Select value={assignAllAgentId} onValueChange={setAssignAllAgentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose Client" />
                  </SelectTrigger>
                  <SelectContent>
                    {usersWithNumbers.map((u: any) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.username || u.firstName || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Agent Payout ($)</Label>
                <Input
                  type="text"
                  value={assignAllPayout}
                  onChange={(e) => setAssignAllPayout(e.target.value)}
                  placeholder="0.000"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setAssignAllDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!assignAllAgentId) {
                    toast({ title: "Error", description: "Please select a client", variant: "destructive" });
                    return;
                  }
                  assignAgentNumbersMutation.mutate({
                    numberIds: Array.from(selectedNumbers),
                    agentId: assignAllAgentId,
                    payout: assignAllPayout,
                  });
                }}
                disabled={assignAgentNumbersMutation.isPending || !assignAllAgentId}
              >
                {assignAgentNumbersMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Assign All
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
