import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Copy, FileText, FileSpreadsheet, Printer, Search, Users, DollarSign, Wallet, BarChart3 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@shared/schema";

export default function StatisticsPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isRTL = language === "ar";

  const [searchTerm, setSearchTerm] = useState("");
  const [recordsPerPage, setRecordsPerPage] = useState<string>("25");
  const [currentPage, setCurrentPage] = useState(1);

  const { data: agents = [], isLoading } = useQuery<User[]>({
    queryKey: [`/api/admin/all-users?adminId=${user?.id}`],
    enabled: isAdmin && !!user?.id,
  });

  const agentUsers = useMemo(() => {
    return agents.filter(u => u.role === "agent");
  }, [agents]);

  const filteredAgents = useMemo(() => {
    if (!searchTerm) return agentUsers;
    const term = searchTerm.toLowerCase();
    return agentUsers.filter(agent => 
      agent.firstName?.toLowerCase().includes(term) ||
      agent.secondName?.toLowerCase().includes(term) ||
      agent.email?.toLowerCase().includes(term) ||
      agent.username?.toLowerCase().includes(term) ||
      agent.uniqueCode?.toLowerCase().includes(term)
    );
  }, [agentUsers, searchTerm]);

  const totalRecords = filteredAgents.length;
  const limit = recordsPerPage === "all" ? Math.max(totalRecords, 1) : parseInt(recordsPerPage);
  const totalPages = Math.max(Math.ceil(totalRecords / limit), 1);
  
  const paginatedAgents = useMemo(() => {
    const start = (currentPage - 1) * limit;
    return filteredAgents.slice(start, start + limit);
  }, [filteredAgents, currentPage, limit]);

  const totalBalances = useMemo(() => {
    return agentUsers.reduce(
      (acc, agent) => ({
        usd: acc.usd + parseFloat(agent.usdBalance || "0"),
        egp: acc.egp + parseFloat(agent.egpBalance || "0"),
      }),
      { usd: 0, egp: 0 }
    );
  }, [agentUsers]);

  const handleCopy = () => {
    const headers = ["Name", "Username", "Email", "Agent Code", "USD", "EGP"];
    const rows = filteredAgents.map(agent => [
      `${agent.firstName || ""} ${agent.secondName || ""}`.trim(),
      agent.username || "",
      agent.email || "",
      agent.uniqueCode || "",
      agent.usdBalance || "0",
      agent.egpBalance || "0",
    ]);
    const text = [headers.join("\t"), ...rows.map(row => row.join("\t"))].join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: t("copiedToClipboard") || "Copied to clipboard" });
  };

  const handleCSV = () => {
    const headers = ["Name", "Username", "Email", "Agent Code", "USD", "EGP"];
    const rows = filteredAgents.map(agent => [
      `${agent.firstName || ""} ${agent.secondName || ""}`.trim(),
      agent.username || "",
      agent.email || "",
      agent.uniqueCode || "",
      agent.usdBalance || "0",
      agent.egpBalance || "0",
    ]);
    const csv = [headers.join(","), ...rows.map(row => row.map(cell => `"${cell}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agent_balances.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t("exportedSuccessfully") || "Exported successfully" });
  };

  const handleExcel = () => {
    const headers = ["Name", "Username", "Email", "Agent Code", "USD", "EGP"];
    const rows = filteredAgents.map(agent => [
      `${agent.firstName || ""} ${agent.secondName || ""}`.trim(),
      agent.username || "",
      agent.email || "",
      agent.uniqueCode || "",
      agent.usdBalance || "0",
      agent.egpBalance || "0",
    ]);
    
    let table = "<table><thead><tr>";
    headers.forEach(h => { table += `<th>${h}</th>`; });
    table += "</tr></thead><tbody>";
    rows.forEach(row => {
      table += "<tr>";
      row.forEach(cell => { table += `<td>${cell}</td>`; });
      table += "</tr>";
    });
    table += "</tbody></table>";
    
    const blob = new Blob([`<html><head><meta charset="UTF-8"></head><body>${table}</body></html>`], {
      type: "application/vnd.ms-excel"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agent_balances.xls";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t("exportedSuccessfully") || "Exported successfully" });
  };

  const handlePrint = () => {
    const headers = ["Name", "Username", "Email", "Agent Code", "USD", "EGP"];
    const rows = filteredAgents.map(agent => [
      `${agent.firstName || ""} ${agent.secondName || ""}`.trim(),
      agent.username || "",
      agent.email || "",
      agent.uniqueCode || "",
      agent.usdBalance || "0",
      agent.egpBalance || "0",
    ]);
    
    let table = `<table border="1" style="border-collapse: collapse; width: 100%;"><thead><tr>`;
    headers.forEach(h => { table += `<th style="padding: 8px; background: #f0f0f0;">${h}</th>`; });
    table += "</tr></thead><tbody>";
    rows.forEach(row => {
      table += "<tr>";
      row.forEach(cell => { table += `<td style="padding: 8px;">${cell}</td>`; });
      table += "</tr>";
    });
    table += "</tbody></table>";
    
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Agent Balances</title>
            <style>body { font-family: Arial, sans-serif; padding: 20px; }</style>
          </head>
          <body>
            <h1>Agent Balances Report</h1>
            ${table}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  if (!isAdmin) {
    return (
      <MainLayout>
        <div className="p-3 lg:p-6">
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-muted-foreground">{t("adminOnly") || "This page is only accessible to administrators"}</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-4" dir={isRTL ? "rtl" : "ltr"}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <BarChart3 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("statistics") || "Statistics"}</h1>
            <p className="text-xs text-muted-foreground">Platform-wide statistics &amp; agent balances</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-border/40 shadow-sm border-l-4 border-l-green-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">{t("totalUsdBalance") || "Total USD Balance"}</CardTitle>
              <DollarSign className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">${totalBalances.usd.toFixed(2)}</div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">{t("totalEgpBalance") || "Total EGP Balance"}</CardTitle>
              <Wallet className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">ج.م{totalBalances.egp.toFixed(2)}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <CardTitle>{t("agentBalances") || "Agent Balances"}</CardTitle>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy">
                  <Copy className="h-4 w-4 me-1" />
                  Copy
                </Button>
                <Button variant="outline" size="sm" onClick={handleCSV} data-testid="button-csv">
                  <FileText className="h-4 w-4 me-1" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={handleExcel} data-testid="button-excel">
                  <FileSpreadsheet className="h-4 w-4 me-1" />
                  Excel
                </Button>
                <Button variant="outline" size="sm" onClick={handlePrint} data-testid="button-print">
                  <Printer className="h-4 w-4 me-1" />
                  Print
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("show") || "Show"}</span>
                <Select value={recordsPerPage} onValueChange={(val) => { setRecordsPerPage(val); setCurrentPage(1); }}>
                  <SelectTrigger className="w-24" data-testid="select-records-per-page">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="200">200</SelectItem>
                    <SelectItem value="500">500</SelectItem>
                    <SelectItem value="1000">1000</SelectItem>
                    <SelectItem value="all">All</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">{t("entries") || "entries"}</span>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("search") || "Search..."}
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="ps-9"
                  data-testid="input-search"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>{t("name") || "Name"}</TableHead>
                        <TableHead>{t("username") || "Username"}</TableHead>
                        <TableHead>{t("email") || "Email"}</TableHead>
                        <TableHead>{t("agentCode") || "Agent Code"}</TableHead>
                        <TableHead className="text-end">USD</TableHead>
                        <TableHead className="text-end">EGP</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedAgents.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            {t("noAgentsFound") || "No agents found"}
                          </TableCell>
                        </TableRow>
                      ) : (
                        paginatedAgents.map((agent, index) => (
                          <TableRow key={agent.id} data-testid={`row-agent-${agent.id}`}>
                            <TableCell>{(currentPage - 1) * limit + index + 1}</TableCell>
                            <TableCell className="font-medium">
                              {`${agent.firstName || ""} ${agent.secondName || ""}`.trim() || "-"}
                            </TableCell>
                            <TableCell>{agent.username || "-"}</TableCell>
                            <TableCell>{agent.email || "-"}</TableCell>
                            <TableCell>
                              <code className="bg-muted px-2 py-1 rounded text-xs">
                                {agent.uniqueCode || "-"}
                              </code>
                            </TableCell>
                            <TableCell className="text-end font-mono text-green-600">
                              ${parseFloat(agent.usdBalance || "0").toFixed(2)}
                            </TableCell>
                            <TableCell className="text-end font-mono text-amber-600">
                              ج.م{parseFloat(agent.egpBalance || "0").toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
                  <p className="text-sm text-muted-foreground">
                    {t("showingEntries") || "Showing"} {Math.min((currentPage - 1) * limit + 1, totalRecords)} {t("to") || "to"} {Math.min(currentPage * limit, totalRecords)} {t("of") || "of"} {totalRecords} {t("entries") || "entries"}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(1)}
                      data-testid="button-first-page"
                    >
                      {isRTL ? ">>" : "<<"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(p => p - 1)}
                      data-testid="button-prev-page"
                    >
                      {isRTL ? ">" : "<"}
                    </Button>
                    <span className="px-3 py-1 text-sm bg-muted rounded">
                      {currentPage} / {totalPages || 1}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage(p => p + 1)}
                      data-testid="button-next-page"
                    >
                      {isRTL ? "<" : ">"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage(totalPages)}
                      data-testid="button-last-page"
                    >
                      {isRTL ? "<<" : ">>"}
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
