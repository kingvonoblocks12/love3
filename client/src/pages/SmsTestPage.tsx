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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Search, Copy, Printer, Pencil, Trash2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, RefreshCw, TestTube, MessageSquare } from "lucide-react";
import type { SmsTestNumber } from "@shared/schema";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface RecentSms {
  id: string;
  time: string | null;
  rangeName: string;
  number: string;
  cli: string;
  sms?: string;
}

// دالة لإخفاء رقم الهاتف (يظهر فقط أول 4 أرقام وآخر 4 أرقام)
const maskNumber = (number: string): string => {
  if (!number) return "-";
  const clean = number.replace(/[^0-9+]/g, '');
  if (clean.length <= 8) return "XXXX";
  const start = clean.substring(0, 4);
  const end = clean.substring(clean.length - 4);
  return `${start}...${end}`;
};

// دالة لإخفاء CLI (يظهر فقط أول حرفين ثم X للباقي)
const maskCli = (cli: string): string => {
  if (!cli) return "-";
  if (cli.length <= 2) return cli + "X".repeat(2);
  return cli.substring(0, 2) + "X".repeat(cli.length - 2);
};

// دالة مساعدة لتنسيق التاريخ
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  } catch (e) {
    return String(dateString);
  }
};

export default function SmsTestPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";
  const isTester = user?.role === "tester";
  const canViewFullDetails = isAdmin || isTester;

  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const urlParams = new URLSearchParams(window.location.search);
  const [selectedRange, setSelectedRange] = useState<string>(urlParams.get("country") || "");
  const [rangeSearch, setRangeSearch] = useState("");
  const [testNumberSearch, setTestNumberSearch] = useState("");
  const [recentSearch, setRecentSearch] = useState("");
  const [leftRecordsPerPage, setLeftRecordsPerPage] = useState<string>("25");
  const [rightRecordsPerPage, setRightRecordsPerPage] = useState<string>("25");
  const [leftPage, setLeftPage] = useState(1);
  const [rightPage, setRightPage] = useState(1);
  const [leftSortCol, setLeftSortCol] = useState<string>("countryName");
  const [leftSortDir, setLeftSortDir] = useState<"asc" | "desc">("asc");
  const [rightSortCol, setRightSortCol] = useState<string>("time");
  const [rightSortDir, setRightSortDir] = useState<"asc" | "desc">("desc");
  const [startDate, setStartDate] = useState(thirtyDaysAgo.toISOString().split('T')[0] + "T00:00:00");
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0] + "T23:59:59");
  const [appliedDates, setAppliedDates] = useState({
    startDate: thirtyDaysAgo.toISOString().split('T')[0] + " 00:00:00",
    endDate: today.toISOString().split('T')[0] + " 23:59:59",
  });
  const [recentError, setRecentError] = useState<string | null>(null);
  const [testNumbersError, setTestNumbersError] = useState<string | null>(null);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SmsTestNumber | null>(null);
  const [formCountryName, setFormCountryName] = useState("");
  const [formNumbers, setFormNumbers] = useState("");

  const { data: testNumbers = [], isLoading: testNumbersLoading, refetch: refetchTestNumbers } = useQuery<SmsTestNumber[]>({
    queryKey: ["/api/sms-test-numbers"],
    queryFn: async () => {
      setTestNumbersError(null);
      try {
        console.log("[SmsTestPage] Fetching test numbers...");
        const res = await fetch(`/api/sms-test-numbers`, { 
          credentials: "include",
          headers: {
            'Accept': 'application/json'
          }
        });
        
        if (!res.ok) {
          const errorText = await res.text();
          console.error("[SmsTestPage] Test numbers fetch error:", errorText);
          setTestNumbersError(`Failed to fetch: ${res.status} - ${errorText}`);
          throw new Error(`Failed to fetch: ${res.status}`);
        }
        
        const data = await res.json();
        console.log("[SmsTestPage] Received test numbers:", data.length, "entries");
        return data;
      } catch (error) {
        console.error("[SmsTestPage] Test numbers error:", error);
        throw error;
      }
    },
    refetchInterval: 10000, // تحديث كل 10 ثواني
    enabled: true,
  });

  const { data: recentSms = [], isLoading: recentLoading, refetch: refetchRecent } = useQuery<RecentSms[]>({
    queryKey: ["/api/tester-recent-sms", appliedDates],
    queryFn: async () => {
      setRecentError(null);
      const params = new URLSearchParams();
      
      if (appliedDates.startDate) {
        params.append("startDate", appliedDates.startDate);
      }
      if (appliedDates.endDate) {
        params.append("endDate", appliedDates.endDate);
      }
      
      console.log("[SmsTestPage] Fetching recent SMS with params:", params.toString());
      
      const res = await fetch(`/api/tester-recent-sms?${params.toString()}`, { 
        credentials: "include",
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error("[SmsTestPage] Recent SMS fetch error:", errorText);
        setRecentError(`Failed to fetch: ${res.status} - ${errorText}`);
        throw new Error(`Failed to fetch: ${res.status}`);
      }
      
      const data = await res.json();
      console.log("[SmsTestPage] Received recent SMS:", data.length, "messages");
      return data;
    },
    refetchInterval: 5000,
    enabled: true,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { countryName: string; numbers: string } }) => {
      const res = await apiRequest("PATCH", `/api/sms-test-numbers/${id}?adminId=${user?.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-test-numbers"] });
      setEditDialogOpen(false);
      setEditingItem(null);
      toast({ title: "Updated", description: "Test number updated successfully" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sms-test-numbers/${id}?adminId=${user?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-test-numbers"] });
      toast({ title: "Deleted", description: "Test number deleted successfully" });
    },
  });

  const uniqueRanges = Array.from(new Set(testNumbers.map(tn => tn.countryName)));

  const filteredTestNumbers = testNumbers.filter(tn => {
    const matchesRange = !selectedRange || selectedRange === "" || selectedRange === "__all__" || tn.countryName === selectedRange;
    const matchesSearch = !testNumberSearch ||
      tn.countryName.toLowerCase().includes(testNumberSearch.toLowerCase()) ||
      tn.numbers.toLowerCase().includes(testNumberSearch.toLowerCase());
    return matchesRange && matchesSearch;
  });

  const expandedTestNumbers = useMemo(() => {
    const rows: { id: string; countryName: string; prefix: string; number: string; payout: string; limits: string; original: SmsTestNumber }[] = [];
    filteredTestNumbers.forEach(tn => {
      const nums = tn.numbers.split(",").map(n => n.trim()).filter(Boolean);
      nums.forEach((num, idx) => {
        const prefix = num.length >= 4 ? num.substring(0, 4) : num;
        rows.push({
          id: `${tn.id}-${idx}`,
          countryName: tn.countryName,
          prefix,
          number: num, // ✅ عرض الرقم كاملاً بدون أي تعتيم
          payout: (tn as any).payout || "0.00",
          limits: (tn as any).limits || "-",
          original: tn,
        });
      });
    });
    return rows;
  }, [filteredTestNumbers]);

  const sortedLeftRows = useMemo(() => {
    const sorted = [...expandedTestNumbers];
    sorted.sort((a, b) => {
      const valA = (a as any)[leftSortCol] || "";
      const valB = (b as any)[leftSortCol] || "";
      return leftSortDir === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
    });
    return sorted;
  }, [expandedTestNumbers, leftSortCol, leftSortDir]);

  const leftPerPage = leftRecordsPerPage === "all" ? sortedLeftRows.length : parseInt(leftRecordsPerPage);
  const leftTotalPages = leftPerPage > 0 ? Math.max(1, Math.ceil(sortedLeftRows.length / leftPerPage)) : 1;
  const leftSafePage = Math.min(leftPage, leftTotalPages);
  const leftStartIdx = (leftSafePage - 1) * leftPerPage;
  const visibleLeftRows = leftRecordsPerPage === "all"
    ? sortedLeftRows
    : sortedLeftRows.slice(leftStartIdx, leftStartIdx + leftPerPage);

  const filteredRecentSms = recentSms.filter(sms =>
    !recentSearch ||
    (sms.number && sms.number.includes(recentSearch)) ||
    (sms.rangeName && sms.rangeName.toLowerCase().includes(recentSearch.toLowerCase())) ||
    (sms.cli && sms.cli.includes(recentSearch))
  );

  const sortedRightRows = useMemo(() => {
    const sorted = [...filteredRecentSms];
    sorted.sort((a, b) => {
      const valA = (a as any)[rightSortCol] || "";
      const valB = (b as any)[rightSortCol] || "";
      return rightSortDir === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
    });
    return sorted;
  }, [filteredRecentSms, rightSortCol, rightSortDir]);

  const rightPerPage = rightRecordsPerPage === "all" ? sortedRightRows.length : parseInt(rightRecordsPerPage);
  const rightTotalPages = rightPerPage > 0 ? Math.max(1, Math.ceil(sortedRightRows.length / rightPerPage)) : 1;
  const rightSafePage = Math.min(rightPage, rightTotalPages);
  const rightStartIdx = (rightSafePage - 1) * rightPerPage;
  const visibleRightRows = rightRecordsPerPage === "all"
    ? sortedRightRows
    : sortedRightRows.slice(rightStartIdx, rightStartIdx + rightPerPage);

  const handleLeftSort = (col: string) => {
    if (leftSortCol === col) setLeftSortDir(d => d === "asc" ? "desc" : "asc");
    else { setLeftSortCol(col); setLeftSortDir("asc"); }
  };

  const handleRightSort = (col: string) => {
    if (rightSortCol === col) setRightSortDir(d => d === "asc" ? "desc" : "asc");
    else { setRightSortCol(col); setRightSortDir("desc"); }
  };

  const handleFilter = () => {
    const params = new URLSearchParams(window.location.search);
    if (selectedRange && selectedRange !== "__all__") params.set("country", selectedRange);
    else params.delete("country");
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    setLeftPage(1);
  };

  const handleApplyDateFilter = () => {
    setAppliedDates({
      startDate: startDate.replace("T", " "),
      endDate: endDate.replace("T", " "),
    });
    setRightPage(1);
  };

  const handleRefresh = () => {
    refetchRecent();
    refetchTestNumbers();
    toast({ title: "Refreshing", description: "Fetching latest data..." });
  };

  const handleCopyNumbers = () => {
    const header = "Range\tPrefix\tTest Number\tPayout\tLimits";
    const data = sortedLeftRows.map(r => `${r.countryName}\t${r.prefix}\t${r.number}\t${r.payout}\t${r.limits}`).join("\n");
    navigator.clipboard.writeText(header + "\n" + data);
    toast({ title: "Copied", description: "Data copied to clipboard" });
  };

  const handleCSVNumbers = () => {
    const header = "Range,Prefix,Test Number,Payout,Limits";
    const data = sortedLeftRows.map(r => `"${r.countryName}","${r.prefix}","${r.number}","${r.payout}","${r.limits}"`).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_test_numbers_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    toast({ title: "Exported", description: "CSV file downloaded" });
  };

  const handleExcelNumbers = () => {
    const header = "Range\tPrefix\tTest Number\tPayout\tLimits";
    const data = sortedLeftRows.map(r => `${r.countryName}\t${r.prefix}\t${r.number}\t${r.payout}\t${r.limits}`).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "application/vnd.ms-excel" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sms_test_numbers_${format(new Date(), "yyyy-MM-dd")}.xls`;
    link.click();
    toast({ title: "Exported", description: "Excel file downloaded" });
  };

  const handlePrintTable = (title: string, headerHtml: string, bodyHtml: string) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`<html><head><title>${title}</title><style>body{font-family:Arial,sans-serif}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background-color:#b8860b;color:white}tr:nth-child(even){background-color:#f9f9f9}h1{color:#333;font-size:18px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>${title} - ${format(new Date(), "yyyy-MM-dd")}</h1><table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></body></html>`);
    printWindow.document.close();
    printWindow.print();
  };

  const handlePDFNumbers = () => {
    const headerHtml = "<th>Range</th><th>Prefix</th><th>Test Number</th><th>Payout</th><th>Limits</th>";
    const bodyHtml = sortedLeftRows.map(r => `<tr><td>${r.countryName}</td><td>${r.prefix}</td><td>${r.number}</td><td>${r.payout}</td><td>${r.limits}</td></tr>`).join("");
    handlePrintTable("SMS Test Numbers", headerHtml, bodyHtml);
  };

  const handleCopyRecent = () => {
    const header = "Date\tRange\tNumber\tCLI\tSMS";
    const data = sortedRightRows.map(sms => {
      const number = canViewFullDetails ? sms.number || "-" : maskNumber(sms.number || "-");
      const cli = canViewFullDetails ? sms.cli || "-" : maskCli(sms.cli || "-");
      const smsText = canViewFullDetails ? (sms as any).sms || "****" : "****";
      return `${sms.time ? formatDate(sms.time) : "-"}\t${sms.rangeName || "-"}\t${number}\t${cli}\t${smsText}`;
    }).join("\n");
    navigator.clipboard.writeText(header + "\n" + data);
    toast({ title: "Copied", description: "Data copied to clipboard" });
  };

  const handleCSVRecent = () => {
    const header = "Date,Range,Number,CLI,SMS";
    const data = sortedRightRows.map(sms => {
      const number = canViewFullDetails ? sms.number || "-" : maskNumber(sms.number || "-");
      const cli = canViewFullDetails ? sms.cli || "-" : maskCli(sms.cli || "-");
      const smsText = canViewFullDetails ? (sms as any).sms || "****" : "****";
      return `"${sms.time ? formatDate(sms.time) : "-"}","${sms.rangeName || "-"}","${number}","${cli}","${smsText}"`;
    }).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `recent_sms_test_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    toast({ title: "Exported", description: "CSV file downloaded" });
  };

  const handleExcelRecent = () => {
    const header = "Date\tRange\tNumber\tCLI\tSMS";
    const data = sortedRightRows.map(sms => {
      const number = canViewFullDetails ? sms.number || "-" : maskNumber(sms.number || "-");
      const cli = canViewFullDetails ? sms.cli || "-" : maskCli(sms.cli || "-");
      const smsText = canViewFullDetails ? (sms as any).sms || "****" : "****";
      return `${sms.time ? formatDate(sms.time) : "-"}\t${sms.rangeName || "-"}\t${number}\t${cli}\t${smsText}`;
    }).join("\n");
    const blob = new Blob([header + "\n" + data], { type: "application/vnd.ms-excel" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `recent_sms_test_${format(new Date(), "yyyy-MM-dd")}.xls`;
    link.click();
    toast({ title: "Exported", description: "Excel file downloaded" });
  };

  const handlePDFRecent = () => {
    const headerHtml = "<th>Date</th><th>Range</th><th>Number</th><th>CLI</th><th>SMS</th>";
    const bodyHtml = sortedRightRows.map(sms => {
      const number = canViewFullDetails ? sms.number || "-" : maskNumber(sms.number || "-");
      const cli = canViewFullDetails ? sms.cli || "-" : maskCli(sms.cli || "-");
      const smsText = canViewFullDetails ? (sms as any).sms || "****" : "****";
      return `<tr><td>${sms.time ? formatDate(sms.time) : "-"}</td><td>${sms.rangeName || "-"}</td><td>${number}</td><td>${cli}</td><td>${smsText}</td></tr>`;
    }).join("");
    handlePrintTable("Recent SMS Test", headerHtml, bodyHtml);
  };

  const handleEditSubmit = () => {
    if (!editingItem || !formCountryName.trim() || !formNumbers.trim()) return;
    updateMutation.mutate({ id: editingItem.id, data: { countryName: formCountryName.trim(), numbers: formNumbers.trim() } });
  };

  const openEditDialog = (item: SmsTestNumber) => {
    setEditingItem(item);
    setFormCountryName(item.countryName);
    setFormNumbers(item.numbers);
    setEditDialogOpen(true);
  };

  const renderPagination = (safePage: number, totalPages: number, setPage: (p: number | ((prev: number) => number)) => void) => {
    if (totalPages <= 1) return null;
    const maxVisible = 5;
    let start = Math.max(1, safePage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);

    return (
      <div className="flex items-center gap-0.5">
        <Button size="sm" variant="outline" className="h-6 w-6 p-0 text-[10px]" onClick={() => setPage(1)} disabled={safePage <= 1}>
          <ChevronsLeft className="h-3 w-3" />
        </Button>
        <Button size="sm" variant="outline" className="h-6 w-6 p-0 text-[10px]" onClick={() => setPage((p: number) => Math.max(1, p - 1))} disabled={safePage <= 1}>
          <ChevronLeft className="h-3 w-3" />
        </Button>
        {pages.map(p => (
          <Button key={p} size="sm" variant={p === safePage ? "default" : "outline"} className={cn("h-6 w-6 p-0 text-[10px]", p === safePage && "bg-primary text-primary-foreground")} onClick={() => setPage(p)}>
            {p}
          </Button>
        ))}
        <Button size="sm" variant="outline" className="h-6 w-6 p-0 text-[10px]" onClick={() => setPage((p: number) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>
          <ChevronRight className="h-3 w-3" />
        </Button>
        <Button size="sm" variant="outline" className="h-6 w-6 p-0 text-[10px]" onClick={() => setPage(totalPages)} disabled={safePage >= totalPages}>
          <ChevronsRight className="h-3 w-3" />
        </Button>
      </div>
    );
  };

  const leftColumns = [
    { key: "countryName", label: "Range" },
    { key: "prefix", label: "Prefix" },
    { key: "number", label: "Test Number" },
    { key: "payout", label: "Payout" },
    { key: "limits", label: "Limits" },
  ];

  const rightColumns = [
    { key: "time", label: "Date" },
    { key: "rangeName", label: "Range" },
    { key: "number", label: "Number" },
    { key: "cli", label: "CLI" },
  ];

  return (
    <MainLayout>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/8 border border-primary/20">
              <TestTube className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-black text-foreground tracking-tight">SMS Test Panel</h1>
              <p className="text-xs text-muted-foreground">Test numbers &amp; real-time incoming messages</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canViewFullDetails && (
              <span className="inline-flex items-center gap-1.5 text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-full font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Admin View
              </span>
            )}
            <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="gap-1.5 h-8 rounded-lg text-xs border-border/60 bg-primary text-primary-foreground hover:bg-primary/90 border-primary">
              <RefreshCw className="h-3 w-3" />
              Show Report
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 2px 12px -2px rgba(0,0,0,0.06)" }}>
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Filter Range:</span>
                <Select value={selectedRange || undefined} onValueChange={(v) => { setSelectedRange(v); setRangeSearch(""); }}>
                  <SelectTrigger className="w-[220px] h-8 text-xs border-border/60">
                    <SelectValue placeholder="All Ranges" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 border-b border-border/40">
                      <Input
                        placeholder="Search ranges..."
                        value={rangeSearch}
                        onChange={(e) => setRangeSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-7 text-xs"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {!rangeSearch && <SelectItem value="__all__">All Ranges</SelectItem>}
                      {uniqueRanges.filter((r) => r.toLowerCase().includes(rangeSearch.toLowerCase())).map((range) => (
                        <SelectItem key={range} value={range}>{range}</SelectItem>
                      ))}
                    </div>
                  </SelectContent>
                </Select>
              </div>
              <Button size="sm" className="h-8 px-4 text-xs rounded-lg" onClick={handleFilter}>
                Apply Filter
              </Button>
              {sortedLeftRows.length > 0 && (
                <span className="ml-auto text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">{sortedLeftRows.length}</span> numbers &bull; <span className="font-bold text-foreground">{sortedRightRows.length}</span> messages
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Two Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* SMS Test Numbers Card */}
          <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.07)" }}>
            <CardHeader className="pb-3 border-b border-border/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-blue-500/10">
                    <TestTube className="h-3.5 w-3.5 text-blue-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">SMS Test Numbers</h3>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{sortedLeftRows.length} entries</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleCopyNumbers}>
                    <Copy className="h-2.5 w-2.5 mr-0.5" />Copy
                  </Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleCSVNumbers}>CSV</Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleExcelNumbers}>XLS</Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handlePDFNumbers}>
                    <Printer className="h-2.5 w-2.5 mr-0.5" />Print
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border/20 bg-muted/20">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">Show:</span>
                  <Select value={leftRecordsPerPage} onValueChange={(v) => { setLeftRecordsPerPage(v); setLeftPage(1); }}>
                    <SelectTrigger className="w-[55px] h-6 text-[10px] border-border/40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="all">All</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={testNumberSearch}
                    onChange={(e) => { setTestNumberSearch(e.target.value); setLeftPage(1); }}
                    className="pl-7 w-[130px] text-[10px] h-6 border-border/40"
                  />
                </div>
              </div>

              {testNumbersError && (
                <div className="mx-4 mt-3 p-2 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs">
                  {testNumbersError}
                </div>
              )}

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b border-border/40">
                      {leftColumns.map(col => (
                        <TableHead
                          key={col.key}
                          className="text-[10px] font-bold uppercase tracking-wide cursor-pointer select-none whitespace-nowrap hover:text-foreground transition-colors py-2.5 text-muted-foreground"
                          onClick={() => handleLeftSort(col.key)}
                        >
                          <div className="flex items-center gap-1">
                            {col.label}
                            {leftSortCol === col.key && (
                              <span className="text-primary text-[9px]">{leftSortDir === "asc" ? "▲" : "▼"}</span>
                            )}
                          </div>
                        </TableHead>
                      ))}
                      {isAdmin && <TableHead className="py-2.5 w-[52px]" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {testNumbersLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i} className="border-b border-border/20">
                          {Array.from({ length: leftColumns.length + (isAdmin ? 1 : 0) }).map((_, j) => (
                            <TableCell key={j}><div className="h-3 w-16 bg-muted rounded animate-pulse" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : visibleLeftRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={leftColumns.length + (isAdmin ? 1 : 0)} className="text-center py-10 text-muted-foreground text-xs">
                          <TestTube className="h-7 w-7 mx-auto mb-2 opacity-15" />
                          No records found
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleLeftRows.map((row, idx) => (
                        <TableRow key={row.id} className={cn("border-b border-border/20 hover:bg-muted/40 transition-colors", idx % 2 !== 0 && "bg-muted/10")}>
                          <TableCell className="text-xs py-2 font-medium">{row.countryName}</TableCell>
                          <TableCell className="text-xs py-2 font-mono text-muted-foreground">{row.prefix}</TableCell>
                          <TableCell className="text-xs py-2 font-mono font-semibold">{row.number}</TableCell>
                          <TableCell className="text-xs py-2">
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">${row.payout}</span>
                          </TableCell>
                          <TableCell className="text-xs py-2 text-muted-foreground">{row.limits || "—"}</TableCell>
                          {isAdmin && (
                            <TableCell className="py-2">
                              <div className="flex items-center gap-0.5">
                                <Button variant="ghost" size="sm" className="h-5 w-5 p-0 rounded" onClick={() => openEditDialog(row.original)}>
                                  <Pencil className="h-3 w-3 text-primary" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-5 w-5 p-0 rounded" onClick={() => deleteMutation.mutate(row.original.id)}>
                                  <Trash2 className="h-3 w-3 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-border/20 bg-muted/10">
                <div className="text-[10px] text-muted-foreground">
                  {sortedLeftRows.length > 0 ? `${leftStartIdx + 1}–${Math.min(leftStartIdx + leftPerPage, sortedLeftRows.length)} of ${sortedLeftRows.length}` : "0 entries"}
                </div>
                {renderPagination(leftSafePage, leftTotalPages, setLeftPage)}
              </div>
            </CardContent>
          </Card>

          {/* Recent SMS Test Card */}
          <Card className="border-border/50 overflow-hidden" style={{ boxShadow: "0 4px 24px -4px rgba(0,0,0,0.07)" }}>
            <CardHeader className="pb-3 border-b border-border/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10">
                    <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Recent SMS Test</h3>
                    <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                      Live — auto refreshes every 5s
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleCopyRecent}>
                    <Copy className="h-2.5 w-2.5 mr-0.5" />Copy
                  </Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleCSVRecent}>CSV</Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleExcelRecent}>XLS</Button>
                  <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handlePDFRecent}>
                    <Printer className="h-2.5 w-2.5 mr-0.5" />Print
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* Date filters + search row */}
              <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-border/20 bg-muted/20">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-muted-foreground">From:</span>
                  <Input
                    type="date"
                    value={startDate.split('T')[0]}
                    onChange={(e) => setStartDate(e.target.value + "T00:00:00")}
                    className="h-6 text-[10px] w-[110px] border-border/40"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-muted-foreground">To:</span>
                  <Input
                    type="date"
                    value={endDate.split('T')[0]}
                    onChange={(e) => setEndDate(e.target.value + "T23:59:59")}
                    className="h-6 text-[10px] w-[110px] border-border/40"
                  />
                </div>
                <Button size="sm" className="h-6 px-2.5 text-[10px] rounded" onClick={handleApplyDateFilter}>
                  Apply
                </Button>
                <div className="flex items-center gap-2 ml-auto">
                  <Select value={rightRecordsPerPage} onValueChange={(v) => { setRightRecordsPerPage(v); setRightPage(1); }}>
                    <SelectTrigger className="w-[55px] h-6 text-[10px] border-border/40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="all">All</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                    <Input
                      placeholder="Search..."
                      value={recentSearch}
                      onChange={(e) => { setRecentSearch(e.target.value); setRightPage(1); }}
                      className="pl-7 w-[120px] text-[10px] h-6 border-border/40"
                    />
                  </div>
                </div>
              </div>

              {recentError && (
                <div className="mx-4 mt-3 p-2 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs">
                  {recentError}
                </div>
              )}

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b border-border/40">
                      {rightColumns.map(col => (
                        <TableHead
                          key={col.key}
                          className="text-[10px] font-bold uppercase tracking-wide cursor-pointer select-none whitespace-nowrap hover:text-foreground transition-colors py-2.5 text-muted-foreground"
                          onClick={() => handleRightSort(col.key)}
                        >
                          <div className="flex items-center gap-1">
                            {col.label}
                            {rightSortCol === col.key && (
                              <span className="text-primary text-[9px]">{rightSortDir === "asc" ? "▲" : "▼"}</span>
                            )}
                          </div>
                        </TableHead>
                      ))}
                      <TableHead className="text-[10px] font-bold uppercase tracking-wide py-2.5 text-muted-foreground">Message</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i} className="border-b border-border/20">
                          {Array.from({ length: 5 }).map((_, j) => (
                            <TableCell key={j}><div className="h-3 w-16 bg-muted rounded animate-pulse" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : visibleRightRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground text-xs">
                          <MessageSquare className="h-7 w-7 mx-auto mb-2 opacity-15" />
                          No messages yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleRightRows.map((sms, idx) => {
                        const displayNumber = canViewFullDetails ? sms.number || "-" : maskNumber(sms.number || "-");
                        const displayCli = canViewFullDetails ? sms.cli || "-" : maskCli(sms.cli || "-");
                        const displaySms = canViewFullDetails ? (sms as any).sms || "****" : "****";
                        return (
                          <TableRow key={sms.id} className={cn("border-b border-border/20 hover:bg-muted/40 transition-colors", idx % 2 !== 0 && "bg-muted/10")}>
                            <TableCell className="text-[10px] py-2 whitespace-nowrap font-mono text-muted-foreground">{sms.time ? formatDate(sms.time) : "—"}</TableCell>
                            <TableCell className="text-xs py-2">
                              {sms.rangeName ? (
                                <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">{sms.rangeName}</span>
                              ) : "—"}
                            </TableCell>
                            <TableCell className="text-xs py-2 font-mono font-semibold">{displayNumber}</TableCell>
                            <TableCell className="text-xs py-2 font-mono text-muted-foreground">{displayCli}</TableCell>
                            <TableCell className="text-xs py-2 text-muted-foreground max-w-[120px] truncate" title={displaySms}>{displaySms}</TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-border/20 bg-muted/10">
                <div className="flex items-center gap-3">
                  <div className="text-[10px] text-muted-foreground">
                    {sortedRightRows.length > 0 ? `${rightStartIdx + 1}–${Math.min(rightStartIdx + rightPerPage, sortedRightRows.length)} of ${sortedRightRows.length}` : "0 entries"}
                  </div>
                  {sortedRightRows.length > 0 && (
                    <span className="text-[10px] font-bold text-primary">{sortedRightRows.length} total</span>
                  )}
                </div>
                {renderPagination(rightSafePage, rightTotalPages, setRightPage)}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Test Number</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Country / Range Name</Label>
              <Input value={formCountryName} onChange={(e) => setFormCountryName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Numbers (comma separated)</Label>
              <Textarea value={formNumbers} onChange={(e) => setFormNumbers(e.target.value)} rows={3} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleEditSubmit} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
