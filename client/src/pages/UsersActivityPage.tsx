import { useState, useMemo } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { formatDateTime } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Activity, Smartphone, Tablet, Monitor } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export default function UsersActivityPage() {
  const { isRTL, language } = useLanguage();
  const { user } = useAuth();
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [filterStart, setFilterStart] = useState(startDate);
  const [filterEnd, setFilterEnd] = useState(endDate);
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState("10");
  const [currentPage, setCurrentPage] = useState(1);

  const isAdmin = user?.role === "admin" || user?.role === "tester";

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["/api/reports/user-activity", filterStart, filterEnd],
    queryFn: async () => {
      const startISO = new Date(filterStart).toISOString();
      const endISO = new Date(`${filterEnd}T23:59:59.999`).toISOString();
      const res = await fetch(`/api/reports/user-activity?startDate=${startISO}&endDate=${endISO}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch activity");
      return res.json();
    },
  });

  const handleFilter = () => {
    setFilterStart(startDate);
    setFilterEnd(endDate);
    setCurrentPage(1);
  };

  const getActivity = (log: any) => {
    if (log.status === "logout") return isRTL ? "تسجيل خروج" : "Logout";
    return isRTL ? "تسجيل دخول" : "Account Login";
  };

  const getDescription = (log: any) => {
    const username = log.username || "-";
    if (log.status === "logout") {
      return `Logged out from ${log.role === "agent" ? "Agent" : log.role === "client" ? "Client" : "Admin"} Account`;
    }
    if (log.status === "success") {
      return `Login Successfull : ${username}`;
    }
    const reason = log.reason || log.failReason || "Frequent Login";
    return `Login Failed : ${username} | ${reason}`;
  };

  const getDeviceInfo = (log: any) => {
    const parts = [];
    if (log.device) parts.push(log.device);
    if (log.browser) parts.push(log.browser);
    if (log.os) parts.push(`(${log.os})`);
    return parts.length > 0 ? parts.join(" ") : "-";
  };

  const filteredData = useMemo(() => {
    if (!searchTerm) return history;
    const term = searchTerm.toLowerCase();
    return history.filter((log: any) =>
      (log.username || "").toLowerCase().includes(term) ||
      getActivity(log).toLowerCase().includes(term) ||
      getDescription(log).toLowerCase().includes(term) ||
      (log.ipAddress || "").toLowerCase().includes(term) ||
      getDeviceInfo(log).toLowerCase().includes(term) ||
      formatDateTime(log.createdAt, language).toLowerCase().includes(term)
    );
  }, [history, searchTerm, language]);

  const perPage = parseInt(pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredData.length / perPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice((safeCurrentPage - 1) * perPage, safeCurrentPage * perPage);
  const startEntry = filteredData.length === 0 ? 0 : (safeCurrentPage - 1) * perPage + 1;
  const endEntry = Math.min(safeCurrentPage * perPage, filteredData.length);

  const headers = [
    isRTL ? "التاريخ" : "DATE",
    isRTL ? "العميل" : "CLIENT",
    isRTL ? "النشاط" : "ACTIVITY",
    isRTL ? "الوصف" : "DESCRIPTION",
    isRTL ? "الجهاز" : "DEVICE",
    isRTL ? "عنوان IP" : "IP",
  ];

  const getTableData = () => {
    return filteredData.map((log: any) => [
      formatDateTime(log.createdAt, language),
      log.username || "-",
      getActivity(log),
      getDescription(log),
      getDeviceInfo(log),
      log.ipAddress || "-",
    ]);
  };

  const handleCopy = () => {
    const rows = getTableData();
    const text = [headers.join("\t"), ...rows.map((r: any[]) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(text);
  };

  const handleCSV = () => {
    const rows = getTableData();
    const csv = [headers.join(","), ...rows.map((r: any[]) => r.map((c: any) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "users-activity.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExcel = () => {
    const rows = getTableData();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users Activity");
    XLSX.writeFile(wb, "users-activity.xlsx");
  };

  const handlePDF = () => {
    const doc = new jsPDF();
    doc.text(isRTL ? "نشاط المستخدمين" : "Users Activity", 14, 16);
    autoTable(doc, {
      head: [headers],
      body: getTableData(),
      startY: 22,
      styles: { fontSize: 8 },
    });
    doc.save("users-activity.pdf");
  };

  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, safeCurrentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  if (user?.role === "client") {
    return (
      <MainLayout>
        <div className="p-3 md:p-4 lg:p-6">
          <div className="text-center py-12 text-muted-foreground">
            {isRTL ? "هذه الصفحة غير متاحة" : "This page is not accessible"}
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Activity className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">
              {isAdmin
                ? (isRTL ? "نشاط المستخدمين" : "Users Activity")
                : (isRTL ? "نشاط العملاء" : "Client Activities")}
            </h1>
            <p className="text-xs text-muted-foreground">Live activity logs &amp; access records</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1 block">
                  {isRTL ? "من" : "From"}
                </label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-40"
                  data-testid="input-start-date"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1 block">
                  {isRTL ? "إلى" : "To"}
                </label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-40"
                  data-testid="input-end-date"
                />
              </div>
              <Button onClick={handleFilter} data-testid="button-filter">
                {isRTL ? "تصفية" : "Filter"}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-muted-foreground">{isRTL ? "عرض" : "Show"}</span>
                <Select value={pageSize} onValueChange={(v) => { setPageSize(v); setCurrentPage(1); }}>
                  <SelectTrigger className="w-20" data-testid="select-page-size">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">{isRTL ? "سجلات" : "records"}</span>

                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy">
                    {isRTL ? "نسخ" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleCSV} data-testid="button-csv">
                    CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExcel} data-testid="button-excel">
                    Excel
                  </Button>
                  <Button variant="outline" size="sm" onClick={handlePDF} data-testid="button-pdf">
                    PDF
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{isRTL ? "بحث" : "Search"}:</span>
                <Input
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-48"
                  data-testid="input-search"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">{isRTL ? "جاري التحميل..." : "Loading..."}</div>
            ) : filteredData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">{isRTL ? "لا توجد سجلات" : "No records found"}</div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{isRTL ? "التاريخ" : "DATE"}</TableHead>
                        <TableHead>{isRTL ? "العميل" : "CLIENT"}</TableHead>
                        <TableHead>{isRTL ? "النشاط" : "ACTIVITY"}</TableHead>
                        <TableHead>{isRTL ? "الوصف" : "DESCRIPTION"}</TableHead>
                        <TableHead>{isRTL ? "الجهاز" : "DEVICE"}</TableHead>
                        <TableHead>{isRTL ? "عنوان IP" : "IP"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedData.map((log: any, idx: number) => {
                        const deviceType = (log.device || "Desktop").toLowerCase();
                        let DeviceIcon = Monitor;
                        if (deviceType.includes("mobile") || deviceType.includes("phone")) DeviceIcon = Smartphone;
                        else if (deviceType.includes("tablet") || deviceType.includes("pad")) DeviceIcon = Tablet;

                        return (
                          <TableRow key={log.id || idx} data-testid={`row-user-activity-${idx}`}>
                            <TableCell className="text-sm whitespace-nowrap">
                              {formatDateTime(log.createdAt, language)}
                            </TableCell>
                            <TableCell className="text-sm font-medium">
                              {log.username || "-"}
                            </TableCell>
                            <TableCell className="text-sm">
                              {getActivity(log)}
                            </TableCell>
                            <TableCell className="text-sm">
                              {log.status !== "logout" && (
                                <Badge
                                  variant={log.status === "success" ? "default" : "destructive"}
                                  className={log.status === "success" ? "bg-green-600 dark:bg-green-700 text-white no-default-hover-elevate" : "no-default-hover-elevate"}
                                >
                                  {log.status === "success" ? (isRTL ? "ناجح" : "Success") : (isRTL ? "فشل" : "Failed")}
                                </Badge>
                              )}
                              <span className={log.status !== "logout" ? "ml-2" : ""}>{getDescription(log)}</span>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              <div className="flex items-center gap-2">
                                <DeviceIcon className="h-3.5 w-3.5" />
                                <span className="font-medium">{getDeviceInfo(log)}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-sm font-medium text-primary">
                              {log.ipAddress || "-"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-sm text-muted-foreground">
                    {isRTL
                      ? `عرض ${startEntry} إلى ${endEntry} من ${filteredData.length} سجل`
                      : `Showing ${startEntry} to ${endEntry} of ${filteredData.length} entries`}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(1)}
                      disabled={safeCurrentPage === 1}
                      data-testid="button-first-page"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={safeCurrentPage === 1}
                      data-testid="button-prev-page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    {getPageNumbers().map(page => (
                      <Button
                        key={page}
                        variant={page === safeCurrentPage ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={safeCurrentPage === totalPages}
                      data-testid="button-next-page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={safeCurrentPage === totalPages}
                      data-testid="button-last-page"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
