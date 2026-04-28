import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, Search, Copy, FileText, FileSpreadsheet, Printer, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const ITEMS_PER_PAGE = 10;

interface ClientNumber {
  id: string;
  number: string;
  rangeName: string;
  rangeId: string;
  prefix: string;
  pattern: string;
  payout: string;
  smsLimitDay: number;
  smsLimitWeek: number;
  status: string;
}

export default function ClientMyNumbers() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRange, setSelectedRange] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);

  const { data: numbers = [], isLoading } = useQuery<ClientNumber[]>({
    queryKey: ["/api/client/my-numbers"],
  });

  const uniqueRanges = Array.from(
    new Map(numbers.map((n) => [n.rangeId, { id: n.rangeId, name: n.rangeName }])).values()
  );

  const filteredNumbers = numbers.filter((num) => {
    let matches = true;
    if (selectedRange !== "") {
      matches = matches && num.rangeId === selectedRange;
    }
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      matches = matches && (
        num.number.toLowerCase().includes(term) ||
        num.rangeName.toLowerCase().includes(term) ||
        num.prefix.toLowerCase().includes(term)
      );
    }
    return matches;
  });

  const totalPages = Math.ceil(filteredNumbers.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedNumbers = filteredNumbers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const showingFrom = filteredNumbers.length > 0 ? startIndex + 1 : 0;
  const showingTo = Math.min(startIndex + ITEMS_PER_PAGE, filteredNumbers.length);

  const getExportData = () => {
    return filteredNumbers.map((num) => ({
      range: num.rangeName,
      prefix: num.prefix,
      number: num.number,
      pattern: num.pattern,
      payout: num.payout,
      limits: `SD: ${num.smsLimitDay} / SW: ${num.smsLimitWeek}`,
      status: num.status,
    }));
  };

  const exportHeaders = ["Range", "Prefix", "Number", "My Pattern", "My Payout", "Limits (SD/SW)", "Status"];

  const handleCopy = () => {
    const data = getExportData();
    const header = exportHeaders.join("\t") + "\n";
    const text = data.map((row) => `${row.range}\t${row.prefix}\t${row.number}\t${row.pattern}\t${row.payout}\t${row.limits}\t${row.status}`).join("\n");
    navigator.clipboard.writeText(header + text);
    toast({ title: t("copied"), description: t("dataCopied") });
  };

  const handleCSV = () => {
    const data = getExportData();
    const header = exportHeaders.join(",") + "\n";
    const csv = data.map((row) => `"${row.range}","${row.prefix}","${row.number}","${row.pattern}","${row.payout}","${row.limits}","${row.status}"`).join("\n");
    const blob = new Blob([header + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "my_numbers.csv";
    link.click();
    toast({ title: t("exported"), description: "CSV" });
  };

  const handleExcel = () => {
    const data = getExportData();
    const ws = XLSX.utils.json_to_sheet(data.map((row) => ({
      "Range": row.range,
      "Prefix": row.prefix,
      "Number": row.number,
      "My Pattern": row.pattern,
      "My Payout": row.payout,
      "Limits (SD/SW)": row.limits,
      "Status": row.status,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "My Numbers");
    XLSX.writeFile(wb, "my_numbers.xlsx");
    toast({ title: t("exported"), description: "Excel" });
  };

  const handlePDF = () => {
    const data = getExportData();
    const doc = new jsPDF();
    doc.text("My Numbers", 14, 15);
    autoTable(doc, {
      head: [exportHeaders],
      body: data.map((row) => [row.range, row.prefix, row.number, row.pattern, row.payout, row.limits, row.status]),
      startY: 20,
    });
    doc.save("my_numbers.pdf");
    toast({ title: t("exported"), description: "PDF" });
  };

  const handlePrint = () => {
    const data = getExportData();
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head><title>My Numbers</title>
            <style>
              body { font-family: Arial, sans-serif; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #f4f4f4; }
              h1 { text-align: center; }
            </style>
          </head>
          <body>
            <h1>My Numbers</h1>
            <table>
              <thead><tr>${exportHeaders.map(h => `<th>${h}</th>`).join("")}</tr></thead>
              <tbody>${data.map((row) => `<tr><td>${row.range}</td><td>${row.prefix}</td><td>${row.number}</td><td>${row.pattern}</td><td>${row.payout}</td><td>${row.limits}</td><td>${row.status}</td></tr>`).join("")}</tbody>
            </table>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
    toast({ title: t("printing"), description: t("printStarted") });
  };

  const handleCopyNumber = (number: string) => {
    navigator.clipboard.writeText(number);
    toast({ title: t("copied"), description: `${number} ${t("copiedToClipboard")}` });
  };

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Phone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t("myNumbers")}</h1>
              <p className="text-xs text-muted-foreground">
                {filteredNumbers.length} {t("numbers")}
              </p>
            </div>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap border-b border-border/40">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Phone className="h-4 w-4 text-primary" />
              {t("myNumbers")}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy">
                <Copy className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Copy
              </Button>
              <Button variant="outline" size="sm" onClick={handleCSV} data-testid="button-csv">
                <FileText className="h-4 w-4 ltr:mr-1 rtl:ml-1" />CSV
              </Button>
              <Button variant="outline" size="sm" onClick={handleExcel} data-testid="button-excel">
                <FileSpreadsheet className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Excel
              </Button>
              <Button variant="outline" size="sm" onClick={handlePDF} data-testid="button-pdf">
                <FileText className="h-4 w-4 ltr:mr-1 rtl:ml-1" />PDF
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrint} data-testid="button-print">
                <Printer className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Print
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-center">
              <div className="flex-1 min-w-[200px]">
                <SearchableSelect
                  options={uniqueRanges.filter((r) => r.id && r.id.trim() !== "").map((r) => ({ value: r.id, label: r.name }))}
                  value={selectedRange}
                  onValueChange={(v) => { setSelectedRange(v); setCurrentPage(1); }}
                  placeholder={t("selectRange")}
                  allLabel={t("all")}
                  searchPlaceholder="Search ranges..."
                  triggerClassName="h-[38px] rounded-lg border-border/50 bg-background/50"
                  data-testid="select-range"
                />
              </div>
              <div className="relative flex-1 min-w-[200px]">
                <Search className={cn("absolute top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60", isRTL ? "right-3" : "left-3")} />
                <Input
                  placeholder={t("searchByNumber")}
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className={cn(
                    "h-[38px] rounded-lg border-border/50 bg-background/50 text-sm transition-all duration-200 hover:border-primary/40 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/20 focus-visible:ring-offset-0 placeholder:text-muted-foreground/60",
                    isRTL ? "pr-10" : "pl-10"
                  )}
                  data-testid="input-search"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("loading")}
              </div>
            ) : filteredNumbers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No numbers available
              </div>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>{t("range")}</TableHead>
                      <TableHead>{t("prefix")}</TableHead>
                      <TableHead>{t("number")}</TableHead>
                      <TableHead>My Pattern</TableHead>
                      <TableHead>{t("myPayout")}</TableHead>
                      <TableHead>Limits (SD/SW)</TableHead>
                      <TableHead>{t("status")}</TableHead>
                      <TableHead>{t("actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedNumbers.map((num) => (
                      <TableRow key={num.id} data-testid={`row-number-${num.id}`}>
                        <TableCell className="whitespace-nowrap">{num.rangeName}</TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.prefix}</TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.number}</TableCell>
                        <TableCell className="whitespace-nowrap">{num.pattern}</TableCell>
                        <TableCell className="whitespace-nowrap">$ {num.payout}</TableCell>
                        <TableCell className="whitespace-nowrap">SD: {num.smsLimitDay} / SW: {num.smsLimitWeek}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {num.status === "available" ? (
                            <Badge variant="default" className="bg-green-600 dark:bg-green-700 text-white">
                              {num.status}
                            </Badge>
                          ) : (
                            <Badge variant="destructive">
                              {num.status}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyNumber(num.number)}
                            data-testid={`button-copy-number-${num.id}`}
                          >
                            <Copy className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Copy
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-4 pt-4">
              <div className="text-sm text-muted-foreground">
                {t("showingEntries")} {showingFrom} to {showingTo} of {filteredNumbers.length} {t("entries")}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(1)} disabled={currentPage === 1} data-testid="button-first">
                  <ChevronsLeft className="h-4 w-4 ltr:mr-1 rtl:ml-1" />{t("first")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1} data-testid="button-prev">
                  <ChevronLeft className="h-4 w-4 ltr:mr-1 rtl:ml-1" />{t("previous")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage >= totalPages} data-testid="button-next">
                  {t("next")}<ChevronRight className="h-4 w-4 ltr:ml-1 rtl:mr-1" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(totalPages)} disabled={currentPage >= totalPages} data-testid="button-last">
                  {t("last")}<ChevronsRight className="h-4 w-4 ltr:ml-1 rtl:mr-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </MainLayout>
  );
}