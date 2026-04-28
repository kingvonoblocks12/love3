// @ts-nocheck
import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Phone, Search, Copy, FileText, FileSpreadsheet, Printer, ChevronRight, ChevronsLeft, Plus, UserPlus, Upload, Download, Pencil, Trash2, Home, ChevronLeft, MoreHorizontal, BarChart3, Database, Loader2, Globe, Users } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { PhoneNumber, Country, SmsRange, Client, User, ExternalDbConnection } from "@shared/schema";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const ITEMS_PER_PAGE = 10;

interface AgentNumber {
  id: string;
  number: string;
  rangeName: string;
  rangeId: string;
  prefix: string;
  pattern: string;
  payout: string;
  smsLimitDay: number;
  clientId: string | null;
  isTest: boolean;
}

interface AdminSmsNumber {
  id: string;
  number: string;
  rangeId: string | null;
  userId: string | null;
  clientId: string | null;
  payout: string | null;
  agentPayout: string | null;
  isTest: boolean | null;
  numberMsgLimit: number | null;
  rangeName: string;
  provider: string;
  prefix: string;
  payterm: string;
  maxSmsLimitDay: number;
  countryId: string | null;
  agent: { id: string; username: string; firstName: string } | null;
}

export default function AdminMyNumbers() {
  const { t, isRTL } = useLanguage();
  const { user, isClient } = useAuth();
  const isAgent = user?.role !== "admin" && user?.role !== "client" && user?.role !== "sub_admin";
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<string>("");
  const [selectedRange, setSelectedRange] = useState<string>("");
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>("");
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [selectedAgent, setSelectedAgent] = useState<string>("");
  const [selectedAllocation, setSelectedAllocation] = useState<string>("");
  const [selectedNumberType, setSelectedNumberType] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showAddNumberDialog, setShowAddNumberDialog] = useState(false);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showUpload2Dialog, setShowUpload2Dialog] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [assignPrice, setAssignPrice] = useState<string>("");

  const [addNumberProvider, setAddNumberProvider] = useState<string>("");
  const [addNumberRange, setAddNumberRange] = useState<string>("");
  const [addNumberCategory, setAddNumberCategory] = useState<string>("General");
  const [addNumberValue, setAddNumberValue] = useState<string>("");
  const [addNumberTestMode, setAddNumberTestMode] = useState<string>("none");
  const [addNumberMaxDay, setAddNumberMaxDay] = useState<string>("0");
  const [addNumberMaxWeek, setAddNumberMaxWeek] = useState<string>("0");
  const [addNumberAgent, setAddNumberAgent] = useState<string>("");
  const [addNumberPayterm, setAddNumberPayterm] = useState<string>("7/1");
  const [addNumberPayout, setAddNumberPayout] = useState<string>("0.00");

  const [uploadProvider, setUploadProvider] = useState<string>("");
  const [uploadCategory, setUploadCategory] = useState<string>("General");
  const [uploadMaxDay, setUploadMaxDay] = useState<string>("0");
  const [uploadMaxWeek, setUploadMaxWeek] = useState<string>("0");

  const [importAccountId, setImportAccountId] = useState<string>("");
  const [importRangeId, setImportRangeId] = useState<string>("");
  const [importCount, setImportCount] = useState<string>("");

  const [activeTab, setActiveTab] = useState<"numbers" | "ranges" | "countries">("numbers");
  const [rangeSearch, setRangeSearch] = useState("");
  const [countriesSearch, setCountriesSearch] = useState("");
  const [assignRangeDialogOpen, setAssignRangeDialogOpen] = useState(false);
  const [assignRangeId, setAssignRangeId] = useState("");
  const [assignRangeName, setAssignRangeName] = useState("");
  const [assignAgentSearch, setAssignAgentSearch] = useState("");
  const [assignCountText, setAssignCountText] = useState("");
  const [assignAgentId, setAssignAgentId] = useState("");

  const { data: agentNumbers = [], isLoading: loadingAgentNumbers } = useQuery<AgentNumber[]>({
    queryKey: ["/api/agent/my-numbers"],
    enabled: isAgent,
  });

  const { data: adminSmsNumbers = [], isLoading: loadingPhoneNumbers } = useQuery<AdminSmsNumber[]>({
    queryKey: ["/api/sms-numbers"],
    enabled: !isAgent,
  });

  const loadingNumbers = isAgent ? loadingAgentNumbers : loadingPhoneNumbers;

  const { data: countries = [] } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
  });

  const { data: smsRanges = [] } = useQuery<SmsRange[]>({
    queryKey: ["/api/admin/sms-ranges", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/sms-ranges?adminId=${user?.id}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id,
  });

  const { data: clientsList = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await fetch(`/api/clients?userId=${user.id}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id,
  });

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/admin/all-users"],
    enabled: !isAgent && !isClient,
  });

  const { data: externalConnections = [] } = useQuery<ExternalDbConnection[]>({
    queryKey: ["/api/external-db/connections"],
    enabled: !isAgent && !isClient,
  });

  const importFromAccountMutation = useMutation({
    mutationFn: async ({ connectionId, rangeId, count }: { connectionId: string; rangeId: string; count: number }) => {
      const res = await apiRequest("POST", `/api/external-db/connections/${connectionId}/fetch-numbers`, {
        rangeId,
        count,
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      setImportAccountId("");
      setImportRangeId("");
      setImportCount("");
      toast({
        title: t("success"),
        description: `${data.imported || 0} ${t("numbers_imported")}, ${data.skipped || 0} ${t("skipped")}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: t("error"),
        description: error.message || "Failed to import numbers",
        variant: "destructive",
      });
    },
  });

  const handleImportFromAccount = () => {
    if (!importAccountId) {
      toast({ title: t("error"), description: "Please select an account", variant: "destructive" });
      return;
    }
    if (!importRangeId) {
      toast({ title: t("error"), description: "Please select a range", variant: "destructive" });
      return;
    }
    const count = parseInt(importCount);
    if (!count || count < 1) {
      toast({ title: t("error"), description: "Please enter a valid number count", variant: "destructive" });
      return;
    }
    importFromAccountMutation.mutate({ connectionId: importAccountId, rangeId: importRangeId, count });
  };

  const addNumberMutation = useMutation({
    mutationFn: async (data: { rangeId: string; number: string; isTest: boolean; userId?: string; payout?: string }) => {
      const res = await apiRequest("POST", "/api/sms-numbers", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      setShowAddNumberDialog(false);
      setAddNumberValue("");
      setAddNumberRange("");
      setAddNumberProvider("");
      setAddNumberCategory("General");
      setAddNumberTestMode("none");
      setAddNumberMaxDay("0");
      setAddNumberMaxWeek("0");
      setAddNumberAgent("");
      setAddNumberPayterm("7/1");
      setAddNumberPayout("0.00");
      toast({ title: t("success"), description: t("numberAdded") });
    },
    onError: (error: any) => {
      toast({ title: t("error"), description: error.message || "Failed to add number", variant: "destructive" });
    },
  });

  const handleConfirmAddNumber = () => {
    if (!addNumberRange) {
      toast({ title: t("error"), description: t("selectRange"), variant: "destructive" });
      return;
    }
    if (!addNumberValue.trim()) {
      toast({ title: t("error"), description: t("enterNumber"), variant: "destructive" });
      return;
    }
    const numbers = addNumberValue.split(/[\n,;]+/).map(n => n.trim()).filter(n => n.length > 0);
    if (numbers.length === 0) {
      toast({ title: t("error"), description: t("enterNumber"), variant: "destructive" });
      return;
    }
    if (numbers.length === 1) {
      addNumberMutation.mutate({
        rangeId: addNumberRange,
        number: numbers[0],
        isTest: addNumberCategory === "Test",
        userId: addNumberAgent && addNumberAgent !== "__none__" ? addNumberAgent : undefined,
        payout: addNumberPayout || "0.00",
      });
    } else {
      bulkAddMutation.mutate(numbers.map(num => ({
        rangeId: addNumberRange,
        number: num,
        isTest: addNumberCategory === "Test",
        userId: addNumberAgent && addNumberAgent !== "__none__" ? addNumberAgent : undefined,
        payout: addNumberPayout || "0.00",
      })));
    }
  };

  const bulkAddMutation = useMutation({
    mutationFn: async (numbers: Array<{ rangeId: string; number: string; isTest: boolean; userId?: string; payout?: string }>) => {
      const res = await apiRequest("POST", "/api/sms-numbers/bulk", { numbers });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      setShowAddNumberDialog(false);
      setAddNumberValue("");
      setAddNumberRange("");
      setAddNumberProvider("");
      setAddNumberCategory("General");
      setAddNumberTestMode("none");
      setAddNumberMaxDay("0");
      setAddNumberMaxWeek("0");
      setAddNumberAgent("");
      setAddNumberPayterm("7/1");
      setAddNumberPayout("0.00");
      const count = Array.isArray(data) ? data.length : 1;
      toast({ title: t("success"), description: `${count} ${t("numbers_imported")}` });
    },
    onError: (error: any) => {
      toast({ title: t("error"), description: error.message || "Failed to add numbers", variant: "destructive" });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async ({ phoneNumberIds, clientId, payout }: { phoneNumberIds: string[]; clientId: string; payout?: string }) => {
      if (isAgent) {
        await apiRequest("POST", "/api/agent/assign-to-client", {
          smsNumberIds: phoneNumberIds,
          clientId,
          payout: payout || undefined,
        });
      } else {
        await apiRequest("POST", "/api/sms-numbers/assign-agent", {
          numberIds: phoneNumberIds,
          agentId: clientId,
          payout: payout || undefined,
        });
      }
    },
    onSuccess: () => {
      if (isAgent) {
        queryClient.invalidateQueries({ queryKey: ["/api/agent/my-numbers"] });
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/sms-numbers"] });
      }
      setSelectedIds(new Set());
      setShowAddDialog(false);
      setSelectedClientId("");
      setAssignPrice("");
      toast({ title: t("success"), description: t("numbersAssigned") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("failedToAssign"), variant: "destructive" });
    },
  });

  const assignToAgentMutation = useMutation({
    mutationFn: async ({ rangeId, agentId, count }: { rangeId: string; agentId: string; count: number }) => {
      const res = await apiRequest("POST", "/api/sms-numbers/assign-agent", { rangeId, agentId, count });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-numbers"] });
      setAssignRangeDialogOpen(false);
      setAssignCountText("");
      setAssignAgentSearch("");
      setAssignAgentId("");
      toast({ title: "Success", description: `${data.assigned ?? 0} number(s) assigned to agent successfully` });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to assign numbers", variant: "destructive" });
    },
  });

  const getCountryName = (countryId: string | null) => {
    if (!countryId) return "-";
    const country = countries.find((c) => c.id === countryId);
    return country?.name || "-";
  };

  const getRangeForNumber = (countryId: string | null) => {
    if (!countryId) return null;
    return smsRanges.find((r) => r.countryId === countryId) || null;
  };

  const getRangeName = (countryId: string | null) => {
    const range = getRangeForNumber(countryId);
    return range?.name || "-";
  };

  const getRangePrefix = (countryId: string | null) => {
    const range = getRangeForNumber(countryId);
    return range?.prefix || "-";
  };

  const getRangePayterm = (countryId: string | null) => {
    const range = getRangeForNumber(countryId);
    if (!range) return "-";
    const payterm = range.payterm || "7/1";
    const parts = payterm.split("/");
    if (parts[0] === "7") return "Weekly";
    if (parts[0] === "30") return "Monthly";
    if (parts[0] === "1") return "Daily";
    return payterm;
  };

  const getRangeSmsLimit = (countryId: string | null) => {
    const range = getRangeForNumber(countryId);
    return range?.maxSmsLimitDay ?? 0;
  };

  const getRangeProvider = (countryId: string | null) => {
    const range = getRangeForNumber(countryId);
    return range?.provider || "-";
  };

  const getClientName = (clientId: string | null | undefined) => {
    if (!clientId) return "-";
    const client = clientsList.find((c) => c.id === clientId);
    return client?.username || client?.name || "-";
  };

  const getAgentName = (userId: string | null | undefined) => {
    if (!userId) return "-";
    const agent = allUsers.find((u) => u.id === userId);
    if (!agent) return "-";
    return agent.username || `${agent.firstName || ""} ${agent.secondName || ""}`.trim() || "-";
  };

  const getPayout = (phone: PhoneNumber) => {
    return phone.payout || "0.00";
  };

  const countriesWithNumbers = countries.filter((c) =>
    adminSmsNumbers.some((n) => n.countryId === c.id)
  );

  const uniqueProviders = Array.from(
    new Set(adminSmsNumbers.map((n) => n.provider).filter((p) => p && p.trim() !== ""))
  );

  const agentsWithNumbers = !isAgent
    ? Array.from(
        new Set(adminSmsNumbers.map((n) => n.userId).filter(Boolean))
      ).map((userId) => {
        const agent = allUsers.find((u) => u.id === userId);
        return agent ? { id: agent.id, name: agent.username || `${agent.firstName || ""} ${agent.secondName || ""}`.trim() } : null;
      }).filter(Boolean) as { id: string; name: string }[]
    : [];

  const agentUniqueRanges = isAgent
    ? Array.from(new Map(agentNumbers.filter(n => n.rangeId).map(n => [n.rangeId, { id: n.rangeId, name: n.rangeName }])).values())
    : [];

  const filteredAgentNumbers = isAgent ? agentNumbers.filter((num) => {
    let matches = true;
    if (selectedRange !== "") {
      matches = matches && num.rangeId === selectedRange;
    }
    if (selectedClientFilter !== "") {
      if (selectedClientFilter === "__unassigned__") {
        matches = matches && !num.clientId;
      } else {
        matches = matches && num.clientId === selectedClientFilter;
      }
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
  }) : [];

  const filteredPhoneNumbers = !isAgent ? adminSmsNumbers.filter((num) => {
    let matches = true;
    if (selectedCountry !== "") {
      matches = matches && num.countryId === selectedCountry;
    }
    if (selectedRange !== "") {
      matches = matches && num.rangeId === selectedRange;
    }
    if (selectedClientFilter !== "") {
      if (selectedClientFilter === "__unassigned__") {
        matches = matches && !num.clientId;
      } else {
        matches = matches && num.clientId === selectedClientFilter;
      }
    }
    if (selectedProvider !== "") {
      matches = matches && num.provider === selectedProvider;
    }
    if (selectedAgent !== "") {
      matches = matches && num.userId === selectedAgent;
    }
    if (selectedAllocation === "allocated") {
      matches = matches && !!num.clientId;
    } else if (selectedAllocation === "unallocated") {
      matches = matches && !num.clientId;
    }
    if (selectedNumberType === "test") {
      matches = matches && num.isTest === true;
    } else if (selectedNumberType === "general") {
      matches = matches && num.isTest !== true;
    }
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      matches = matches && (
        num.number.toLowerCase().includes(term) ||
        num.rangeName.toLowerCase().includes(term) ||
        num.provider.toLowerCase().includes(term)
      );
    }
    return matches;
  }) : [];

  const totalFilteredCount = isAgent ? filteredAgentNumbers.length : filteredPhoneNumbers.length;
  const totalPages = Math.ceil(totalFilteredCount / ITEMS_PER_PAGE);
  const paginatedAgentNumbers = isAgent ? filteredAgentNumbers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  ) : [];
  const paginatedPhoneNumbers = !isAgent ? filteredPhoneNumbers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  ) : [];

  const paginatedItems = isAgent ? paginatedAgentNumbers : paginatedPhoneNumbers;
  const allPageSelected = paginatedItems.length > 0 && paginatedItems.every((p) => selectedIds.has(p.id));

  const filteredRangesForTab = smsRanges.filter(r => {
    if (!rangeSearch.trim()) return true;
    const q = rangeSearch.toLowerCase().trim();
    return (
      r.name.toLowerCase().includes(q) ||
      (r.prefix || "").toLowerCase().includes(q) ||
      (r.provider || "").toLowerCase().includes(q)
    );
  });
  const allAgentsList = allUsers.filter((u: any) =>
    u.role !== "admin" && u.role !== "client" && u.role !== "sub_admin"
  );
  const filteredAgentsList = allAgentsList.filter((u: any) =>
    !assignAgentSearch ||
    (u.username || "").toLowerCase().includes(assignAgentSearch.toLowerCase()) ||
    (u.firstName || "").toLowerCase().includes(assignAgentSearch.toLowerCase()) ||
    (u.secondName || "").toLowerCase().includes(assignAgentSearch.toLowerCase())
  );

  const toggleSelectAll = () => {
    const newSet = new Set(selectedIds);
    if (allPageSelected) {
      paginatedItems.forEach((p) => newSet.delete(p.id));
    } else {
      paginatedItems.forEach((p) => newSet.add(p.id));
    }
    setSelectedIds(newSet);
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const handleAddToClient = () => {
    if (selectedIds.size === 0) {
      toast({ title: t("error"), description: t("selectNumbers"), variant: "destructive" });
      return;
    }
    setShowAddDialog(true);
  };

  const handleConfirmAssign = () => {
    if (!selectedClientId) {
      toast({ title: t("error"), description: t("selectClient"), variant: "destructive" });
      return;
    }
    assignMutation.mutate({
      phoneNumberIds: Array.from(selectedIds),
      clientId: selectedClientId,
      payout: assignPrice || undefined,
    });
  };

  const resetFilters = () => {
    setSelectedRange("");
    setSelectedClientFilter("");
    setSearchTerm("");
    setSelectedCountry("");
    setSelectedProvider("");
    setSelectedAgent("");
    setSelectedAllocation("");
    setSelectedNumberType("");
    setCurrentPage(1);
  };

  const startEntry = totalFilteredCount > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0;
  const endEntry = Math.min(currentPage * ITEMS_PER_PAGE, totalFilteredCount);

  const getExportData = () => {
    if (isAgent) {
      return filteredAgentNumbers.map((num) => ({
        range: num.rangeName,
        prefix: num.prefix,
        number: num.number,
        myPayout: `${num.pattern} $ ${num.payout}`,
        client: getClientName(num.clientId),
        payout: `$ ${num.payout}`,
        limit: `SD : ${num.smsLimitDay}`,
      }));
    }
    return filteredPhoneNumbers.map((phone) => ({
      provider: getRangeProvider(phone.countryId),
      range: getRangeName(phone.countryId),
      category: phone.isActive === false ? "Test" : "General",
      prefix: getRangePrefix(phone.countryId),
      number: phone.number,
      myPayout: `${getRangePayterm(phone.countryId)} $ ${getPayout(phone)}`,
      agent: getAgentName(phone.userId),
      payout: `$ ${getPayout(phone)}`,
      limit: `SD : ${getRangeSmsLimit(phone.countryId)}`,
    }));
  };

  const exportHeaders = isAgent
    ? ["Range", "Prefix", "Number", "My Payout", "Client", "Payout", "Limit"]
    : ["Provider", "Range", "Category", "Prefix", "Number", "My Payout", "Agent", "Payout", "Limit"];

  const handleCopy = () => {
    const data = getExportData();
    const header = exportHeaders.join("\t") + "\n";
    const text = data.map((row) => exportHeaders.map((h) => (row as any)[h.toLowerCase().replace(" ", "")] || (row as any)[h.toLowerCase()] || "").join("\t")).join("\n");
    const rows = data.map((row) => {
      const vals = Object.values(row);
      return vals.join("\t");
    }).join("\n");
    navigator.clipboard.writeText(header + rows);
    toast({ title: t("copied"), description: t("dataCopied") });
  };

  const handleCSV = () => {
    const data = getExportData();
    const header = exportHeaders.join(",") + "\n";
    const csv = data.map((row) => Object.values(row).map(v => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([header + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "sms_numbers.csv";
    link.click();
    toast({ title: t("exported"), description: "CSV" });
  };

  const handleExcel = () => {
    const data = getExportData();
    const sheetData = data.map((row) => {
      const obj: Record<string, string> = {};
      exportHeaders.forEach((h, i) => {
        obj[h] = Object.values(row)[i] as string;
      });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(sheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS Numbers");
    XLSX.writeFile(wb, "sms_numbers.xlsx");
    toast({ title: t("exported"), description: "Excel" });
  };

  const handlePDF = () => {
    const data = getExportData();
    const doc = new jsPDF();
    doc.text("SMS Numbers", 14, 15);
    autoTable(doc, {
      head: [exportHeaders],
      body: data.map((row) => Object.values(row)),
      startY: 20,
    });
    doc.save("sms_numbers.pdf");
    toast({ title: t("exported"), description: "PDF" });
  };

  const handlePrint = () => {
    const data = getExportData();
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head><title>SMS Numbers</title>
            <style>
              body { font-family: Arial, sans-serif; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #f4f4f4; }
              h1 { text-align: center; }
            </style>
          </head>
          <body>
            <h1>SMS Numbers</h1>
            <table>
              <thead><tr>${exportHeaders.map(h => `<th>${h}</th>`).join("")}</tr></thead>
              <tbody>${data.map((row) => `<tr>${Object.values(row).map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody>
            </table>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
    toast({ title: t("printing"), description: t("printStarted") });
  };

  const rangesForProvider = addNumberProvider
    ? smsRanges.filter((r) => r.provider === addNumberProvider)
    : smsRanges;

  return (
    <MainLayout>
      <div className="space-y-4">
        {!isAgent && (
          <>
            <div className="flex items-center gap-1 text-sm text-muted-foreground" data-testid="breadcrumb-sms-numbers">
              <Home className="h-3.5 w-3.5" />
              <span>Home</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span>SMS Module</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="text-foreground font-medium">SMS Numbers</span>
            </div>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Database className="h-4 w-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold">{t("add_numbers_from_account")}</h2>
                </div>
                {externalConnections.length === 0 ? (
                  <p className="text-sm text-muted-foreground" data-testid="text-no-connections">
                    {t("no_external_connections")}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3 items-end">
                    <div className="min-w-[200px] flex-1">
                      <Label className="text-xs text-muted-foreground mb-1 block">{t("account")}</Label>
                      <Select value={importAccountId || undefined} onValueChange={setImportAccountId}>
                        <SelectTrigger data-testid="select-import-account">
                          <SelectValue placeholder={t("select_account")} />
                        </SelectTrigger>
                        <SelectContent>
                          {externalConnections.map((conn) => (
                            <SelectItem key={conn.id} value={conn.id}>{conn.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="min-w-[200px] flex-1">
                      <Label className="text-xs text-muted-foreground mb-1 block">{t("range")}</Label>
                      <Select value={importRangeId || undefined} onValueChange={setImportRangeId}>
                        <SelectTrigger data-testid="select-import-range">
                          <SelectValue placeholder={t("select_range")} />
                        </SelectTrigger>
                        <SelectContent>
                          {smsRanges.map((range) => (
                            <SelectItem key={range.id} value={range.id}>{range.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="min-w-[120px] w-[150px]">
                      <Label className="text-xs text-muted-foreground mb-1 block">{t("number_count")}</Label>
                      <Input
                        type="number"
                        min="1"
                        placeholder="e.g. 100"
                        value={importCount}
                        onChange={(e) => setImportCount(e.target.value)}
                        data-testid="input-import-count"
                      />
                    </div>
                    <Button
                      size="default"
                      onClick={handleImportFromAccount}
                      disabled={importFromAccountMutation.isPending}
                      data-testid="button-import-from-account"
                    >
                      {importFromAccountMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin ltr:mr-1 rtl:ml-1" />
                      ) : (
                        <Download className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                      )}
                      {importFromAccountMutation.isPending ? t("importing") : t("fetch_numbers")}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {activeTab === "numbers" && (
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h1 className="text-xl lg:text-2xl font-bold" data-testid="text-page-title">SMS Numbers</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Here you can add numbers that you got from your provider, you can set various services to your numbers and route them to your agents.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => setShowAddNumberDialog(true)} data-testid="button-add-number">
                    <Plus className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Add Number
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowUploadDialog(true)} data-testid="button-upload-numbers">
                    <Upload className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Upload
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowUpload2Dialog(true)} data-testid="button-upload-numbers-2">
                    <Upload className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Upload 2
                  </Button>
                </div>
              </div>
            )}
            <div className="flex gap-1 border-b border-border/40">
              <button
                onClick={() => setActiveTab("numbers")}
                className={cn(
                  "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
                  activeTab === "numbers" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
                data-testid="tab-numbers"
              >
                Numbers
              </button>
              {!isAgent && (
                <button
                  onClick={() => setActiveTab("ranges")}
                  className={cn(
                    "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
                    activeTab === "ranges" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                  data-testid="tab-ranges"
                >
                  SMS Ranges
                </button>
              )}
              {!isAgent && (
                <button
                  onClick={() => setActiveTab("countries")}
                  className={cn(
                    "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
                    activeTab === "countries" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                  data-testid="tab-countries"
                >
                  Countries
                </button>
              )}
            </div>
          </>
        )}

        {isAgent && (
          <div className="flex items-center justify-between flex-wrap gap-4">
            <h1 className="text-xl lg:text-2xl font-bold">{t("myNumbers")}</h1>
            <Badge variant="secondary" className="gap-1">
              <Phone className="h-3 w-3" />
              {totalFilteredCount} {t("numbers")}
            </Badge>
          </div>
        )}

        {(isAgent || activeTab === "numbers") && <Card>
          <CardContent className="p-4 space-y-4">
            {!isAgent ? (
              <>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-base font-semibold">Manage SMS Numbers</h2>
                  <Badge variant="secondary" className="gap-1">
                    <Phone className="h-3 w-3" />
                    {totalFilteredCount} entries
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="min-w-[150px] flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">Provider</Label>
                    <Select value={selectedProvider || undefined} onValueChange={(v) => { setSelectedProvider(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                      <SelectTrigger data-testid="select-provider-filter">
                        <SelectValue placeholder="All Providers" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">All Providers</SelectItem>
                        {uniqueProviders.map((p) => (
                          <SelectItem key={p} value={p!}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-[150px] flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">Range</Label>
                    <Select value={selectedRange || undefined} onValueChange={(v) => { setSelectedRange(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                      <SelectTrigger data-testid="select-range-filter">
                        <SelectValue placeholder="All Ranges" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">{t("all")}</SelectItem>
                        {smsRanges.map((range) => (
                          <SelectItem key={range.id} value={range.id}>{range.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-[150px] flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">Agent</Label>
                    <SearchableSelect
                      options={allAgentsList.map((a) => ({ value: a.id, label: a.username || `${a.firstName || ""} ${a.secondName || ""}`.trim() }))}
                      value={selectedAgent}
                      onValueChange={(v) => { setSelectedAgent(v); setCurrentPage(1); }}
                      placeholder="All Agents"
                      allLabel="All Agents"
                      searchPlaceholder="Search agents..."
                      data-testid="select-agent-filter"
                    />
                  </div>
                  <div className="min-w-[130px] flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">Number Type</Label>
                    <Select value={selectedNumberType || undefined} onValueChange={(v) => { setSelectedNumberType(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                      <SelectTrigger data-testid="select-number-type-filter">
                        <SelectValue placeholder="All" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">All</SelectItem>
                        <SelectItem value="test">Test</SelectItem>
                        <SelectItem value="general">General</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-[180px] flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">Search</Label>
                    <div className="relative">
                      <Search className={cn("absolute top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground", isRTL ? "right-3" : "left-3")} />
                      <Input
                        placeholder="Search by number..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        className={cn(isRTL ? "pr-10" : "pl-10")}
                        data-testid="input-search-number"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 items-center justify-between">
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
                    <Button variant="outline" size="sm" onClick={() => { }} data-testid="button-export-report">
                      <Download className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Export Report
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { }} data-testid="button-show-report">
                      <BarChart3 className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Show Report
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    {!isClient && (
                      <Button size="sm" variant="outline" onClick={handleAddToClient} data-testid="button-add-to-client">
                        <UserPlus className="h-4 w-4 ltr:mr-1 rtl:ml-1" />{isAgent ? "Assign to Client" : "Assign to User"}
                      </Button>
                    )}
                    <Button variant="destructive" size="sm" onClick={resetFilters} data-testid="button-filter-reset">
                      {t("filter")}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="flex-1 min-w-[200px]">
                    <Select value={selectedRange || undefined} onValueChange={(v) => { setSelectedRange(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                      <SelectTrigger data-testid="select-range-filter">
                        <SelectValue placeholder={`${t("all")} - ${t("selectRange")}`} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">{t("all")}</SelectItem>
                        {agentUniqueRanges.map((range) => (
                          <SelectItem key={range.id} value={range.id}>{range.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <Select value={selectedClientFilter || undefined} onValueChange={(v) => { setSelectedClientFilter(v === "__all__" ? "" : v); setCurrentPage(1); }}>
                      <SelectTrigger data-testid="select-client-filter">
                        <SelectValue placeholder={`${t("all")} - ${t("selectClient")}`} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">{t("all")}</SelectItem>
                        <SelectItem value="__unassigned__">Unassigned</SelectItem>
                        {clientsList.map((client) => (
                          <SelectItem key={client.id} value={client.id}>{client.username} {client.name ? `(${client.name})` : ""}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={resetFilters} variant="destructive" data-testid="button-filter-reset">
                    {t("filter")}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={cn("absolute top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground", isRTL ? "right-3" : "left-3")} />
                    <Input
                      placeholder={t("searchByNumber")}
                      value={searchTerm}
                      onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                      className={cn(isRTL ? "pr-10" : "pl-10")}
                      data-testid="input-search-number"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isClient && (
                    <Button size="sm" onClick={handleAddToClient} data-testid="button-add-to-client">
                      <Plus className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Add
                    </Button>
                  )}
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
              </>
            )}

            {selectedIds.size > 0 && (
              <div className="text-sm text-muted-foreground">
                {selectedIds.size} {t("numbers")} selected
              </div>
            )}

            {loadingNumbers ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("loading")}
              </div>
            ) : totalFilteredCount === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("noData")}
              </div>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-[40px]">
                        <Checkbox
                          checked={allPageSelected}
                          onCheckedChange={toggleSelectAll}
                          data-testid="checkbox-select-all"
                        />
                      </TableHead>
                      {isAgent ? (
                        <>
                          <TableHead>{t("range")}</TableHead>
                          <TableHead>{t("prefix")}</TableHead>
                          <TableHead>{t("number")}</TableHead>
                          <TableHead>{t("myPayout")}</TableHead>
                          <TableHead>{t("client")}</TableHead>
                          <TableHead>{t("payout")}</TableHead>
                          <TableHead>{t("limit")}</TableHead>
                        </>
                      ) : (
                        <>
                          <TableHead>Provider</TableHead>
                          <TableHead>Range</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Prefix</TableHead>
                          <TableHead>Number</TableHead>
                          <TableHead>My Payout</TableHead>
                          <TableHead>Agent</TableHead>
                          <TableHead>Payout</TableHead>
                          <TableHead>Limits</TableHead>
                          <TableHead>Action</TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isAgent ? paginatedAgentNumbers.map((num) => (
                      <TableRow key={num.id} data-testid={`row-phone-${num.id}`}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(num.id)}
                            onCheckedChange={() => toggleSelect(num.id)}
                            data-testid={`checkbox-phone-${num.id}`}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{num.rangeName}</TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.prefix}</TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.number}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-sm">{num.pattern}</span>
                          <br />
                          <span className="text-xs text-muted-foreground">$ {num.payout}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{getClientName(num.clientId)}</TableCell>
                        <TableCell className="whitespace-nowrap">$ {num.payout}</TableCell>
                        <TableCell className="whitespace-nowrap">SD : {num.smsLimitDay}</TableCell>
                      </TableRow>
                    )) : (paginatedPhoneNumbers as AdminSmsNumber[]).map((num) => (
                      <TableRow key={num.id} data-testid={`row-phone-${num.id}`}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(num.id)}
                            onCheckedChange={() => toggleSelect(num.id)}
                            data-testid={`checkbox-phone-${num.id}`}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{num.provider || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">{num.rangeName || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={num.isTest ? "destructive" : "secondary"}>
                            {num.isTest ? "Test" : "General"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.prefix || "-"}</TableCell>
                        <TableCell className="font-mono whitespace-nowrap">{num.number}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-sm">{num.payterm || "-"}</span>
                          <br />
                          <span className="text-xs text-muted-foreground">$ {num.payout || "0.00"}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{num.agent?.username || getAgentName(num.userId)}</TableCell>
                        <TableCell className="whitespace-nowrap">$ {num.agentPayout || num.payout || "0.00"}</TableCell>
                        <TableCell className="whitespace-nowrap">SD : {num.maxSmsLimitDay ?? 0}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" data-testid={`button-action-${num.id}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem data-testid={`button-edit-${num.id}`}>
                                <Pencil className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive" data-testid={`button-delete-${num.id}`}>
                                <Trash2 className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 flex-wrap gap-2">
              <div className="text-sm text-muted-foreground" data-testid="text-pagination-info">
                Showing {startEntry} to {endEntry} of {totalFilteredCount} entries
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(1)} disabled={currentPage === 1} data-testid="button-first">
                  <ChevronsLeft className="h-4 w-4 ltr:mr-1 rtl:ml-1" />First
                </Button>
                <Button variant="outline" size="sm" onClick={() => { if (currentPage > 1) setCurrentPage(currentPage - 1); }} disabled={currentPage <= 1} data-testid="button-prev">
                  <ChevronLeft className="h-4 w-4 ltr:mr-1 rtl:ml-1" />Prev
                </Button>
                <Button variant="outline" size="sm" onClick={() => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); }} disabled={currentPage >= totalPages} data-testid="button-next">
                  Next<ChevronRight className="h-4 w-4 ltr:ml-1 rtl:mr-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>}

        {!isAgent && activeTab === "ranges" && (
          <>
            <Card className="border-border/40 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/40">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    <span className="text-sm font-semibold">SMS Ranges / Countries</span>
                  </div>
                  <div className="relative w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search ranges..."
                      value={rangeSearch}
                      onChange={(e) => setRangeSearch(e.target.value)}
                      className="pl-8 h-9 text-xs"
                      data-testid="input-search-ranges"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="text-xs font-semibold py-3">Name</TableHead>
                        <TableHead className="text-xs font-semibold py-3">Prefix</TableHead>
                        <TableHead className="text-xs font-semibold py-3">Provider</TableHead>
                        <TableHead className="text-xs font-semibold py-3">Status</TableHead>
                        <TableHead className="text-xs font-semibold py-3">Agent Payout</TableHead>
                        <TableHead className="text-xs font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRangesForTab.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-12 text-muted-foreground text-sm">
                            No ranges found
                          </TableCell>
                        </TableRow>
                      ) : filteredRangesForTab.map((range, idx) => (
                        <TableRow
                          key={range.id}
                          className={cn("hover:bg-muted/30 transition-colors", idx % 2 === 0 ? "bg-background" : "bg-muted/10")}
                          data-testid={`row-range-${range.id}`}
                        >
                          <TableCell className="text-xs py-2.5 font-medium">{range.name}</TableCell>
                          <TableCell className="text-xs py-2.5 font-mono text-muted-foreground">{range.prefix || "-"}</TableCell>
                          <TableCell className="text-xs py-2.5 text-muted-foreground">{range.provider || "-"}</TableCell>
                          <TableCell className="text-xs py-2.5">
                            {range.active ? (
                              <Badge className="text-[10px] h-5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15">Active</Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] h-5">Inactive</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs py-2.5 font-mono text-amber-600 dark:text-amber-400 font-semibold">
                            ${range.agentPayout || "0.00"}
                          </TableCell>
                          <TableCell className="text-xs py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                setAssignRangeId(range.id);
                                setAssignRangeName(range.name);
                                setAssignCountText("");
                                setAssignAgentSearch("");
                                setAssignAgentId("");
                                setAssignRangeDialogOpen(true);
                              }}
                              data-testid={`button-assign-range-${range.id}`}
                            >
                              <Users className="h-3 w-3" />
                              Assign to Agent
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Dialog open={assignRangeDialogOpen} onOpenChange={setAssignRangeDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Assign Numbers to Agent
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="text-sm text-muted-foreground">
                    Range: <span className="font-medium text-foreground">{assignRangeName}</span>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Select Agent</label>
                    <Input
                      placeholder="Search agents..."
                      value={assignAgentSearch}
                      onChange={(e) => { setAssignAgentSearch(e.target.value); setAssignAgentId(""); }}
                      className="h-9 text-xs"
                      data-testid="input-agent-search"
                    />
                    {assignAgentSearch && filteredAgentsList.length > 0 && !assignAgentId && (
                      <div className="border border-border/40 rounded-md max-h-40 overflow-y-auto">
                        {filteredAgentsList.map((agent: any) => (
                          <div
                            key={agent.id}
                            className="px-3 py-2 text-xs hover:bg-muted/50 cursor-pointer transition-colors"
                            onClick={() => {
                              const displayName = agent.username || `${agent.firstName || ""} ${agent.secondName || ""}`.trim() || agent.name || "";
                              setAssignAgentId(agent.id);
                              setAssignAgentSearch(displayName);
                            }}
                            data-testid={`option-agent-${agent.id}`}
                          >
                            <span className="font-medium">
                              {agent.username || `${agent.firstName || ""} ${agent.secondName || ""}`.trim() || agent.name || agent.id}
                            </span>
                            {agent.username && (agent.firstName || agent.secondName) && (
                              <span className="text-muted-foreground ml-2">
                                {`${agent.firstName || ""} ${agent.secondName || ""}`.trim()}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Number of Numbers to Assign</label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="e.g. 50"
                      value={assignCountText}
                      onChange={(e) => setAssignCountText(e.target.value)}
                      className="h-9 text-xs"
                      data-testid="input-assign-count"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAssignRangeDialogOpen(false)} data-testid="button-cancel-assign-range">
                    Cancel
                  </Button>
                  <Button
                    disabled={!assignAgentId || !assignCountText || assignToAgentMutation.isPending}
                    onClick={() => {
                      const count = parseInt(assignCountText);
                      if (!assignAgentId || isNaN(count) || count < 1) return;
                      assignToAgentMutation.mutate({ rangeId: assignRangeId, agentId: assignAgentId, count });
                    }}
                    data-testid="button-confirm-assign-range"
                  >
                    {assignToAgentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                    Assign
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}

        {!isAgent && activeTab === "countries" && (
          <>
            <Card className="border-border/40 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/40">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    <span className="text-sm font-semibold">Countries / Ranges</span>
                    <Badge variant="secondary" className="text-[10px] h-5 px-1.5">{smsRanges.length}</Badge>
                  </div>
                  <div className="relative w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search countries..."
                      value={countriesSearch}
                      onChange={(e) => setCountriesSearch(e.target.value)}
                      className="pl-8 h-9 text-xs"
                      data-testid="input-search-countries"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {(() => {
                  const q = countriesSearch.toLowerCase().trim();
                  const filtered = smsRanges.filter(r =>
                    !q ||
                    r.name.toLowerCase().includes(q) ||
                    (r.prefix || "").toLowerCase().includes(q) ||
                    (r.provider || "").toLowerCase().includes(q)
                  );
                  if (filtered.length === 0) {
                    return (
                      <div className="text-center py-12 text-muted-foreground text-sm">
                        {countriesSearch ? "No countries match your search" : "No countries found"}
                      </div>
                    );
                  }
                  return (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableHead className="text-xs font-semibold py-3">#</TableHead>
                            <TableHead className="text-xs font-semibold py-3">Country / Range</TableHead>
                            <TableHead className="text-xs font-semibold py-3">Prefix</TableHead>
                            <TableHead className="text-xs font-semibold py-3">Provider</TableHead>
                            <TableHead className="text-xs font-semibold py-3">Available</TableHead>
                            <TableHead className="text-xs font-semibold py-3">Total Numbers</TableHead>
                            <TableHead className="text-xs font-semibold py-3 text-amber-600 dark:text-amber-400">Agent Payout</TableHead>
                            <TableHead className="text-xs font-semibold py-3 text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((range, idx) => {
                            const total = (range.availableCount || 0) + (range.unavailableCount || 0);
                            return (
                              <TableRow
                                key={range.id}
                                className={cn("hover:bg-muted/30 transition-colors cursor-pointer", idx % 2 === 0 ? "bg-background" : "bg-muted/10")}
                                data-testid={`row-country-${range.id}`}
                              >
                                <TableCell className="text-xs py-2.5 text-muted-foreground">{idx + 1}</TableCell>
                                <TableCell className="text-xs py-2.5 font-medium">{range.name}</TableCell>
                                <TableCell className="text-xs py-2.5 font-mono text-muted-foreground">{range.prefix || "-"}</TableCell>
                                <TableCell className="text-xs py-2.5 text-muted-foreground">{range.provider || "-"}</TableCell>
                                <TableCell className="text-xs py-2.5">
                                  <Badge className="text-[10px] h-5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15 font-mono">
                                    {range.availableCount || 0}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-xs py-2.5 font-mono text-muted-foreground">{total}</TableCell>
                                <TableCell className="text-xs py-2.5 font-mono text-amber-600 dark:text-amber-400 font-semibold">
                                  ${range.agentPayout || "0.00"}
                                </TableCell>
                                <TableCell className="text-xs py-2.5 text-right">
                                  <Button
                                    size="sm"
                                    className="h-7 text-xs gap-1"
                                    onClick={() => {
                                      setAssignRangeId(range.id);
                                      setAssignRangeName(range.name);
                                      setAssignCountText("");
                                      setAssignAgentSearch("");
                                      setAssignAgentId("");
                                      setAssignRangeDialogOpen(true);
                                    }}
                                    data-testid={`button-assign-country-${range.id}`}
                                  >
                                    <UserPlus className="h-3 w-3" />
                                    Add to Agent
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </>
        )}

        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                {isAgent ? "Assign Numbers to Client" : "Assign Numbers to User"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="text-sm text-muted-foreground">
                {selectedIds.size} {t("numbers")} selected
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Username</label>
                <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                  <SelectTrigger data-testid="select-assign-client">
                    <SelectValue placeholder={isAgent ? "Select a client" : "Select a user"} />
                  </SelectTrigger>
                  <SelectContent>
                    {isAgent ? clientsList.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.username} {client.name ? `(${client.name})` : ""}
                      </SelectItem>
                    )) : allUsers.filter(u => u.role !== "admin" && u.role !== "sub_admin").map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.username || `${u.firstName || ""} ${u.secondName || ""}`.trim()} ({u.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Price (optional)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Set price for client"
                  value={assignPrice}
                  onChange={(e) => setAssignPrice(e.target.value)}
                  data-testid="input-assign-price"
                />
                <p className="text-xs text-muted-foreground">Leave empty to keep current price</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)} data-testid="button-cancel-assign">
                Cancel
              </Button>
              <Button onClick={handleConfirmAssign} disabled={assignMutation.isPending} data-testid="button-confirm-assign">
                {assignMutation.isPending ? "Assigning..." : "Add"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showAddNumberDialog} onOpenChange={setShowAddNumberDialog}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                Add Number
              </DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Provider</Label>
                  <Select value={addNumberProvider} onValueChange={setAddNumberProvider}>
                    <SelectTrigger data-testid="select-add-provider">
                      <SelectValue placeholder="Select Provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueProviders.map((p) => (
                        <SelectItem key={p} value={p!}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Range</Label>
                  <Select value={addNumberRange} onValueChange={setAddNumberRange}>
                    <SelectTrigger data-testid="select-add-range">
                      <SelectValue placeholder="Select Range" />
                    </SelectTrigger>
                    <SelectContent>
                      {rangesForProvider.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Number Category</Label>
                  <Select value={addNumberCategory} onValueChange={setAddNumberCategory}>
                    <SelectTrigger data-testid="select-add-category">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="General">General</SelectItem>
                      <SelectItem value="Test">Test</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Number</Label>
                  <Input
                    placeholder="Enter number"
                    value={addNumberValue}
                    onChange={(e) => setAddNumberValue(e.target.value)}
                    data-testid="input-add-number"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Set Test Number</Label>
                  <Select value={addNumberTestMode} onValueChange={setAddNumberTestMode}>
                    <SelectTrigger data-testid="select-add-test-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="first">First</SelectItem>
                      <SelectItem value="3random">3 Random</SelectItem>
                      <SelectItem value="none">None</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Maximum SMS in Day</Label>
                  <Input
                    type="number"
                    min="0"
                    value={addNumberMaxDay}
                    onChange={(e) => setAddNumberMaxDay(e.target.value)}
                    data-testid="input-add-max-day"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Maximum SMS in Week</Label>
                  <Input
                    type="number"
                    min="0"
                    value={addNumberMaxWeek}
                    onChange={(e) => setAddNumberMaxWeek(e.target.value)}
                    data-testid="input-add-max-week"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Agent Allocation</Label>
                  <Select value={addNumberAgent} onValueChange={setAddNumberAgent}>
                    <SelectTrigger data-testid="select-add-agent">
                      <SelectValue placeholder="Select Agent" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No Agent</SelectItem>
                      {allUsers.filter((u) => u.role !== "admin" && u.role !== "client").map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.username || `${u.firstName || ""} ${u.secondName || ""}`.trim()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Payment Term</Label>
                  <Select value={addNumberPayterm} onValueChange={setAddNumberPayterm}>
                    <SelectTrigger data-testid="select-add-payterm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["1/1", "7/1", "7/7", "15/15", "15/30", "30/15", "30/30", "30/45", "30/60"].map((pt) => (
                        <SelectItem key={pt} value={pt}>{pt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Agent Payout</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={addNumberPayout}
                    onChange={(e) => setAddNumberPayout(e.target.value)}
                    data-testid="input-add-payout"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddNumberDialog(false)} data-testid="button-cancel-add-number">
                Cancel
              </Button>
              <Button onClick={handleConfirmAddNumber} disabled={addNumberMutation.isPending || bulkAddMutation.isPending} data-testid="button-confirm-add-number">
                {(addNumberMutation.isPending || bulkAddMutation.isPending) ? (
                  <Loader2 className="h-4 w-4 animate-spin ltr:mr-1 rtl:ml-1" />
                ) : null}
                {(addNumberMutation.isPending || bulkAddMutation.isPending) ? t("importing") : t("addNumber")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload Numbers
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select value={uploadProvider} onValueChange={setUploadProvider}>
                  <SelectTrigger data-testid="select-upload-provider">
                    <SelectValue placeholder="Select Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueProviders.map((p) => (
                      <SelectItem key={p} value={p!}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Number Category</Label>
                <Select value={uploadCategory} onValueChange={setUploadCategory}>
                  <SelectTrigger data-testid="select-upload-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General</SelectItem>
                    <SelectItem value="Test">Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>CSV File</Label>
                <Input type="file" accept=".csv" data-testid="input-upload-file" />
              </div>
              <div className="space-y-2">
                <Label>Max SMS Day</Label>
                <Input
                  type="number"
                  min="0"
                  value={uploadMaxDay}
                  onChange={(e) => setUploadMaxDay(e.target.value)}
                  data-testid="input-upload-max-day"
                />
              </div>
              <div className="space-y-2">
                <Label>Max SMS Week</Label>
                <Input
                  type="number"
                  min="0"
                  value={uploadMaxWeek}
                  onChange={(e) => setUploadMaxWeek(e.target.value)}
                  data-testid="input-upload-max-week"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowUploadDialog(false)} data-testid="button-cancel-upload">
                Cancel
              </Button>
              <Button onClick={() => {
                toast({ title: "Info", description: "Upload functionality will be connected to the backend." });
                setShowUploadDialog(false);
              }} data-testid="button-confirm-upload">
                Upload
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showUpload2Dialog} onOpenChange={setShowUpload2Dialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload Numbers 2
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select value={uploadProvider} onValueChange={setUploadProvider}>
                  <SelectTrigger data-testid="select-upload2-provider">
                    <SelectValue placeholder="Select Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueProviders.map((p) => (
                      <SelectItem key={p} value={p!}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Number Category</Label>
                <Select value={uploadCategory} onValueChange={setUploadCategory}>
                  <SelectTrigger data-testid="select-upload2-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General</SelectItem>
                    <SelectItem value="Test">Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>CSV File</Label>
                <Input type="file" accept=".csv" data-testid="input-upload2-file" />
              </div>
              <div className="space-y-2">
                <Label>Max SMS Day</Label>
                <Input
                  type="number"
                  min="0"
                  value={uploadMaxDay}
                  onChange={(e) => setUploadMaxDay(e.target.value)}
                  data-testid="input-upload2-max-day"
                />
              </div>
              <div className="space-y-2">
                <Label>Max SMS Week</Label>
                <Input
                  type="number"
                  min="0"
                  value={uploadMaxWeek}
                  onChange={(e) => setUploadMaxWeek(e.target.value)}
                  data-testid="input-upload2-max-week"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowUpload2Dialog(false)} data-testid="button-cancel-upload2">
                Cancel
              </Button>
              <Button onClick={() => {
                toast({ title: "Info", description: "Upload functionality will be connected to the backend." });
                setShowUpload2Dialog(false);
              }} data-testid="button-confirm-upload2">
                Upload
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
