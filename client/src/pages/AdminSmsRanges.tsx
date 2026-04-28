import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { 
  Radio, Plus, Loader2, Users, Trash2, Search, Pencil, 
  Copy, FileText, FileSpreadsheet, Download, Printer, Phone, 
  ChevronDown, ChevronRight, RotateCcw, AlertTriangle, Globe, Gauge, Hash
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState, useMemo, Fragment, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/lib/utils";
import type { SmsRange, Country, SmsNumber } from "@shared/schema";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

// ❌ حذف هذا السطر
// import { useNavigate } from "react-router-dom";

interface SmsNumberWithDetails extends SmsNumber {
  agent: { id: string; username: string; firstName: string | null } | null;
  rangeName: string;
  rangePayout?: string;
}

interface UserWithNumbers {
  id: string;
  username: string;
  firstName: string | null;
  secondName: string | null;
  email: string;
  numberCount: number;
  numbers: SmsNumber[];
}

const PAYTERM_OPTIONS = [
  "1/1", "7/1", "7/7", "15/15", "15/30", "30/15", "30/30", "30/45", "30/60",
];

const CLI_LIMITS_OPTIONS = ["None", "1", "2", "3", "5", "10", "20", "50", "100"];

const createRangeSchema = z.object({
  name: z.string().min(1, "Range name is required"),
  provider: z.string().default(""),
  prefix: z.string().default(""),
  active: z.boolean().default(true),
  currency: z.string().default("USD"),
  payterm: z.string().default("7/1"),
  cliList: z.string().default("None"),
  payout: z.string().default("0"),
  agentPayout: z.string().default("0"),
  maxSmsLimitDay: z.number().default(0),
  maxSmsLimitWeek: z.number().default(0),
  testNumber: z.string().default(""),
  memoText: z.string().default(""),
  payout_1_1: z.string().default("0"),
  payout_7_1: z.string().default("0"),
  payout_7_7: z.string().default("0"),
  payout_15_15: z.string().default("0"),
  payout_15_30: z.string().default("0"),
  payout_30_15: z.string().default("0"),
  payout_30_30: z.string().default("0"),
  payout_30_45: z.string().default("0"),
  payout_30_60: z.string().default("0"),
  phoneNumbers: z.string().optional(),
});

export default function AdminSmsRanges() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  
  // ✅ التحقق من صلاحية المستخدم - إذا لم يكن أدمن، يوجه إلى الصفحة الرئيسية
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  
  useEffect(() => {
    if (!isAdmin) {
      // ✅ استخدام window.location بدلاً من useNavigate
      window.location.href = "/";
      toast({
        title: "Access Denied",
        description: "You don't have permission to access this page",
        variant: "destructive",
      });
    }
  }, [isAdmin, toast]);

  const [rangeDialogOpen, setRangeDialogOpen] = useState(false);
  const [editingRange, setEditingRange] = useState<SmsRange | null>(null);
  const [searchRange, setSearchRange] = useState("");
  const [filterCurrency, setFilterCurrency] = useState("all");
  const [filterCountry, setFilterCountry] = useState("all");
  const [addNumbersDialogOpen, setAddNumbersDialogOpen] = useState(false);
  const [addNumbersRange, setAddNumbersRange] = useState<SmsRange | null>(null);
  const [addNumbersText, setAddNumbersText] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [deleteNumbersDialogOpen, setDeleteNumbersDialogOpen] = useState(false);
  const [deleteNumbersRange, setDeleteNumbersRange] = useState<SmsRange | null>(null);
  const [deleteNumbersConfirm, setDeleteNumbersConfirm] = useState("");
  const [rangeLimitDialog, setRangeLimitDialog] = useState<{ open: boolean; range: SmsRange | null; value: string }>({ open: false, range: null, value: "" });
  const [numberLimitDialog, setNumberLimitDialog] = useState<{ open: boolean; range: SmsRange | null }>({ open: false, range: null });
  const [numberLimitValues, setNumberLimitValues] = useState<Record<string, string>>({});
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLimitValue, setBulkLimitValue] = useState("0");
  const [searchUsers, setSearchUsers] = useState("");

  const rangeForm = useForm({
    resolver: zodResolver(createRangeSchema),
    defaultValues: {
      name: "",
      provider: "",
      prefix: "",
      active: true,
      currency: "USD",
      payterm: "7/1",
      cliList: "None",
      payout: "0",
      agentPayout: "0",
      maxSmsLimitDay: 0,
      maxSmsLimitWeek: 0,
      testNumber: "",
      memoText: "",
      payout_1_1: "0",
      payout_7_1: "0",
      payout_7_7: "0",
      payout_15_15: "0",
      payout_15_30: "0",
      payout_30_15: "0",
      payout_30_30: "0",
      payout_30_45: "0",
      payout_30_60: "0",
      phoneNumbers: "",
    },
  });

  const { data: smsRanges = [], isLoading: rangesLoading } = useQuery<SmsRange[]>({
    queryKey: ["/api/sms-ranges"],
    enabled: isAdmin,
    refetchInterval: 8000,
  });

  const { data: countries = [] } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
    enabled: isAdmin,
  });

  const { data: smsNumbers = [] } = useQuery<SmsNumberWithDetails[]>({
    queryKey: [`/api/sms-numbers?adminId=${user?.id}`],
    enabled: !!user?.id && isAdmin,
    refetchInterval: 8000,
  });

  const { data: usersWithNumbers = [], isLoading: usersLoading } = useQuery<UserWithNumbers[]>({
    queryKey: [`/api/users-with-numbers?adminId=${user?.id}`],
    enabled: !!user?.id && isAdmin,
  });

  const deleteUserNumbersMutation = useMutation({
    mutationFn: async (userId: string) => {
      return apiRequest("DELETE", `/api/sms-numbers/by-user/${userId}?adminId=${user?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-numbers?adminId=${user?.id}`] });
      toast({ title: "SMS Numbers", description: "All user numbers deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete user numbers", variant: "destructive" });
    },
  });

  // ✅ دالة جديدة لحذف الأرقام فقط من الرينج
  const deleteRangeNumbersMutation = useMutation({
    mutationFn: async (rangeId: string) => {
      const rangeNumbers = smsNumbers.filter(n => n.rangeId === rangeId);
      const numberIds = rangeNumbers.map(n => n.id);
      
      if (numberIds.length === 0) {
        throw new Error("No numbers found in this range");
      }
      
      return apiRequest("POST", "/api/sms-numbers/delete-test-batch", { numberIds });
    },
    onSuccess: (_data, rangeId) => {
      const range = smsRanges.find(r => r.id === rangeId);
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-numbers?adminId=${user?.id}`] });
      toast({ 
        title: "Numbers Deleted", 
        description: `All numbers in range "${range?.name}" have been deleted` 
      });
      setDeleteNumbersDialogOpen(false);
      setDeleteNumbersRange(null);
      setDeleteNumbersConfirm("");
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete numbers", 
        variant: "destructive" 
      });
    },
  });

  const setRangeLimitMutation = useMutation({
    mutationFn: async ({ rangeId, limit }: { rangeId: string; limit: number }) =>
      apiRequest("POST", `/api/sms-ranges/${rangeId}/msg-limit`, { limit }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      toast({ title: "Range Limit Set", description: "Message limit updated successfully" });
      setRangeLimitDialog({ open: false, range: null, value: "" });
    },
    onError: () => toast({ title: "Error", description: "Failed to set range limit", variant: "destructive" }),
  });

  const setNumberLimitMutation = useMutation({
    mutationFn: async ({ numberId, limit }: { numberId: string; limit: number }) => {
      const res = await apiRequest("POST", `/api/sms-numbers/${numberId}/msg-limit`, { limit });
      return res.json();
    },
    onSuccess: (data: any, variables) => {
      if (data?.deleted) {
        // Immediately remove deleted number from cache without waiting for refetch
        queryClient.setQueryData([`/api/sms-numbers?adminId=${user?.id}`], (old: any[]) =>
          old ? old.filter((n: any) => n.id !== variables.numberId) : old
        );
        toast({ title: "Number Deleted", description: "Number exceeded limit and was permanently removed." });
      } else {
        toast({ title: "Number Limit Set", description: "Message limit updated successfully" });
      }
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
    },
    onError: () => toast({ title: "Error", description: "Failed to set number limit", variant: "destructive" }),
  });

  const setBulkNumberLimitMutation = useMutation({
    mutationFn: async ({ ids, limit }: { ids: string[]; limit: number }) => {
      await Promise.all(ids.map(id => apiRequest("POST", `/api/sms-numbers/${id}/msg-limit`, { limit })));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      toast({ title: "Bulk Limit Set", description: "Message limits updated for all selected numbers" });
      setBulkSelectedIds(new Set());
      setBulkLimitValue("0");
    },
    onError: () => toast({ title: "Error", description: "Failed to set bulk limits", variant: "destructive" }),
  });

  const createRangeMutation = useMutation({
    mutationFn: async (data: z.infer<typeof createRangeSchema>) => {
      const rangeResponse = await apiRequest("POST", "/api/admin/sms-ranges", { 
        name: data.name,
        provider: data.provider,
        prefix: data.prefix,
        active: data.active,
        currency: data.currency,
        payterm: data.payterm,
        cliList: data.cliList,
        payout: data.payout,
        agentPayout: data.agentPayout,
        maxSmsLimitDay: data.maxSmsLimitDay,
        maxSmsLimitWeek: data.maxSmsLimitWeek,
        testNumber: data.testNumber,
        memoText: data.memoText,
        payout_1_1: data.payout_1_1,
        payout_7_1: data.payout_7_1,
        payout_7_7: data.payout_7_7,
        payout_15_15: data.payout_15_15,
        payout_15_30: data.payout_15_30,
        payout_30_15: data.payout_30_15,
        payout_30_30: data.payout_30_30,
        payout_30_45: data.payout_30_45,
        payout_30_60: data.payout_30_60,
        phoneNumbers: data.phoneNumbers,
        adminId: user?.id 
      });
      const rangeData = await rangeResponse.json();
      return rangeData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      toast({ title: t("smsRanges"), description: "Range created successfully" });
      setRangeDialogOpen(false);
      setEditingRange(null);
      rangeForm.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create range", variant: "destructive" });
    },
  });

  const updateRangeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: z.infer<typeof createRangeSchema> }) => {
      const response = await apiRequest("PATCH", `/api/admin/sms-ranges/${id}`, {
        name: data.name,
        provider: data.provider,
        prefix: data.prefix,
        active: data.active,
        currency: data.currency,
        payterm: data.payterm,
        cliList: data.cliList,
        payout: data.payout,
        agentPayout: data.agentPayout,
        maxSmsLimitDay: data.maxSmsLimitDay,
        maxSmsLimitWeek: data.maxSmsLimitWeek,
        testNumber: data.testNumber,
        memoText: data.memoText,
        payout_1_1: data.payout_1_1,
        payout_7_1: data.payout_7_1,
        payout_7_7: data.payout_7_7,
        payout_15_15: data.payout_15_15,
        payout_15_30: data.payout_15_30,
        payout_30_15: data.payout_30_15,
        payout_30_30: data.payout_30_30,
        payout_30_45: data.payout_30_45,
        payout_30_60: data.payout_30_60,
        adminId: user?.id,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      toast({ title: t("smsRanges"), description: "Range updated successfully" });
      setRangeDialogOpen(false);
      setEditingRange(null);
      rangeForm.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update range", variant: "destructive" });
    },
  });

  const deleteRangeMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/sms-ranges/${id}?adminId=${user?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      toast({ title: t("smsRanges"), description: "Range deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete range", variant: "destructive" });
    },
  });

  const reclaimNumbersMutation = useMutation({
    mutationFn: async ({ userId, rangeId }: { userId: string; rangeId?: string }) => {
      return apiRequest("POST", `/api/sms-numbers/reclaim/${userId}`, { rangeId });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
      toast({ title: "Numbers Reclaimed", description: `${data.reclaimed} number(s) returned to inventory` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reclaim numbers", variant: "destructive" });
    },
  });

  const addNumbersToRangeMutation = useMutation({
    mutationFn: async ({ rangeId, numbersText }: { rangeId: string; numbersText: string }) => {
      const lines = numbersText.split(/[\n,;]+/).map(n => n.trim()).filter(n => n.length > 0);
      if (lines.length === 0) throw new Error("No numbers provided");
      
      const range = smsRanges.find(r => r.id === rangeId);
      
      const numbers = lines.map(number => ({
        number,
        rangeId,
        payout: range?.payout || "0.00",
        agentPayout: range?.agentPayout || "0.00",
      }));
      
      return apiRequest("POST", "/api/sms-numbers/bulk", { numbers });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [`/api/sms-numbers?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users-with-numbers?adminId=${user?.id}`] });
      const lines = variables.numbersText.split(/[\n,;]+/).map(n => n.trim()).filter(n => n.length > 0);
      toast({ title: "Numbers Added", description: `${lines.length} number(s) added to range` });
      setAddNumbersDialogOpen(false);
      setAddNumbersRange(null);
      setAddNumbersText("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add numbers", variant: "destructive" });
    },
  });

  const toggleRangeActiveMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      return apiRequest("PATCH", `/api/admin/sms-ranges/${id}`, {
        active,
        adminId: user?.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges"] });
    },
  });

  const handleEditRange = (range: SmsRange) => {
    setEditingRange(range);
    rangeForm.reset({
      name: range.name,
      provider: range.provider || "",
      prefix: range.prefix || "",
      active: range.active ?? true,
      currency: range.currency || "USD",
      payterm: range.payterm || "7/1",
      cliList: range.cliList || "None",
      payout: range.payout || "0",
      agentPayout: (range as any).agentPayout || "0",
      maxSmsLimitDay: range.maxSmsLimitDay ?? 0,
      maxSmsLimitWeek: (range as any).maxSmsLimitWeek ?? 0,
      testNumber: (range as any).testNumber || "",
      memoText: range.memoText || "",
      payout_1_1: range.payout_1_1 || "0",
      payout_7_1: range.payout_7_1 || "0",
      payout_7_7: range.payout_7_7 || "0",
      payout_15_15: range.payout_15_15 || "0",
      payout_15_30: range.payout_15_30 || "0",
      payout_30_15: range.payout_30_15 || "0",
      payout_30_30: range.payout_30_30 || "0",
      payout_30_45: range.payout_30_45 || "0",
      payout_30_60: range.payout_30_60 || "0",
      phoneNumbers: "",
    });
    setRangeDialogOpen(true);
  };

  const handleRangeSubmit = (data: z.infer<typeof createRangeSchema>) => {
    if (editingRange) {
      updateRangeMutation.mutate({ id: editingRange.id, data });
    } else {
      createRangeMutation.mutate(data);
    }
  };

  const handleDeleteNumbers = (range: SmsRange) => {
    const rangeNumbers = smsNumbers.filter(n => n.rangeId === range.id);
    if (rangeNumbers.length === 0) {
      toast({ 
        title: "No Numbers", 
        description: "This range has no numbers to delete", 
        variant: "destructive" 
      });
      return;
    }
    setDeleteNumbersRange(range);
    setDeleteNumbersDialogOpen(true);
  };

  const confirmDeleteNumbers = () => {
    if (deleteNumbersRange && deleteNumbersConfirm.toUpperCase() === "DELETE") {
      deleteRangeNumbersMutation.mutate(deleteNumbersRange.id);
    } else {
      toast({ 
        title: "Confirmation Failed", 
        description: "Please type DELETE to confirm", 
        variant: "destructive" 
      });
    }
  };

  const filteredRanges = useMemo(() => {
    return smsRanges.filter((range) => {
      if (filterCurrency !== "all" && range.currency !== filterCurrency) return false;
      if (filterCountry !== "all" && range.countryId !== filterCountry) return false;
      if (!searchRange.trim()) return true;
      const term = searchRange.trim().toLowerCase();
      return (
        range.name.toLowerCase().includes(term) ||
        (range.provider || "").toLowerCase().includes(term) ||
        (range.prefix || "").toLowerCase().includes(term)
      );
    });
  }, [smsRanges, searchRange, filterCurrency, filterCountry]);

  const filteredUsersWithNumbers = useMemo(() => {
    if (!searchUsers.trim()) return usersWithNumbers;
    const term = searchUsers.trim().toLowerCase();
    return usersWithNumbers.filter((u) =>
      (u.username || "").toLowerCase().includes(term) ||
      (u.firstName || "").toLowerCase().includes(term) ||
      (u.secondName || "").toLowerCase().includes(term) ||
      (u.email || "").toLowerCase().includes(term)
    );
  }, [usersWithNumbers, searchUsers]);

  const getExportRows = () =>
    filteredRanges.map((r, i) => ({
      "#": i + 1,
      Range: r.name,
      Prefix: r.prefix || "",
      "Test Number": (r as any).testNumber || "",
      Currency: r.currency || "USD",
      "Admin Payout": r.payout || "0",
      "Agent Payout": (r as any).agentPayout || "0",
      "Payout 1/1": r.payout_1_1 || "0",
      "Payout 7/1": r.payout_7_1 || "0",
      "Payout 30/45": r.payout_30_45 || "0",
      Memo: r.memoText || "",
    }));

  const handleExportCSV = () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => `"${(r as any)[h]}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sms_ranges.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMS Ranges");
    XLSX.writeFile(wb, "sms_ranges.xlsx");
  };

  const handleExportPDF = () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("SMS Ranges", 14, 15);
    const headers = Object.keys(rows[0]);
    autoTable(doc, {
      head: [headers],
      body: rows.map((r) => headers.map((h) => String((r as any)[h]))),
      startY: 20,
      styles: { fontSize: 8 },
    });
    doc.save("sms_ranges.pdf");
  };

  // إذا لم يكن المستخدم أدمن، لا تعرض أي شيء (سيتم التوجيه في useEffect)
  if (!isAdmin) {
    return null;
  }

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        {/* Page Header */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Globe className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">SMS Ranges</h1>
            <p className="text-xs text-muted-foreground">Manage SMS ranges, prefixes &amp; payout rates</p>
          </div>
        </div>

        <Tabs defaultValue="ranges" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ranges" data-testid="tab-ranges">
              <Radio className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
              {t("smsRanges")}
            </TabsTrigger>
            <TabsTrigger value="users" data-testid="tab-users">
              <Users className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
              Users with Numbers
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ranges" className="mt-6">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-row items-center justify-between gap-4 flex-wrap">
                  <CardTitle className="flex items-center gap-2">
                    <Radio className="h-5 w-5" />
                    MANAGE SMS RANGES
                  </CardTitle>
                  <Button onClick={() => { setEditingRange(null); rangeForm.reset(); setRangeDialogOpen(true); }} data-testid="button-add-range">
                    <Plus className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                    Add Range
                  </Button>
                </div>
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="min-w-[160px]">
                    <label className="text-xs text-muted-foreground mb-1 block">Currency</label>
                    <Select value={filterCurrency} onValueChange={setFilterCurrency}>
                      <SelectTrigger data-testid="select-filter-currency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Currencies</SelectItem>
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="EUR">EUR</SelectItem>
                        <SelectItem value="GBP">GBP</SelectItem>
                        <SelectItem value="EGP">EGP</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {countries.length > 0 && (
                    <div className="min-w-[160px]">
                      <label className="text-xs text-muted-foreground mb-1 block">Country</label>
                      <Select value={filterCountry} onValueChange={setFilterCountry}>
                        <SelectTrigger data-testid="select-filter-country">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Countries</SelectItem>
                          {countries.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search..."
                      value={searchRange}
                      onChange={(e) => setSearchRange(e.target.value)}
                      className="ltr:pl-10 rtl:pr-10"
                      data-testid="input-search-range"
                    />
                  </div>
                </div>
                <div className="flex gap-1 flex-wrap border-t pt-3">
                  <Button variant="outline" size="sm" onClick={handleExportCSV} data-testid="button-range-csv">
                    <FileText className="h-3.5 w-3.5 ltr:mr-1 rtl:ml-1" />
                    CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportExcel} data-testid="button-range-excel">
                    <FileSpreadsheet className="h-3.5 w-3.5 ltr:mr-1 rtl:ml-1" />
                    Excel
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportPDF} data-testid="button-range-pdf">
                    <Download className="h-3.5 w-3.5 ltr:mr-1 rtl:ml-1" />
                    PDF
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {rangesLoading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {t("loading")}
                  </div>
                ) : filteredRanges.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {t("noData")}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Provider</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Prefix</TableHead>
                          <TableHead>Active</TableHead>
                          <TableHead>Currency</TableHead>
                          <TableHead>Payterm</TableHead>
                          <TableHead>Admin Payout</TableHead>
                          <TableHead>Agent Payout</TableHead>
                          <TableHead>CLIList</TableHead>
                          <TableHead>Qty/Free</TableHead>
                          <TableHead className="text-orange-600 dark:text-orange-400">Range Limit</TableHead>
                          <TableHead>Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredRanges.map((range) => {
                          const totalCount = smsNumbers.filter(n => n.rangeId === range.id).length;
                          const freeCount = smsNumbers.filter(n => n.rangeId === range.id && !n.userId).length;
                          
                          return (
                            <TableRow key={range.id} data-testid={`row-range-${range.id}`}>
                              <TableCell className="font-medium whitespace-nowrap">{range.provider || "-"}</TableCell>
                              <TableCell className="whitespace-nowrap">{range.name}</TableCell>
                              <TableCell className="font-mono whitespace-nowrap">{range.prefix || "-"}</TableCell>
                              <TableCell>
                                <Switch
                                  checked={range.active ?? true}
                                  onCheckedChange={(checked) => toggleRangeActiveMutation.mutate({ id: range.id, active: checked })}
                                  data-testid={`switch-active-${range.id}`}
                                />
                              </TableCell>
                              <TableCell>{range.currency || "USD"}</TableCell>
                              <TableCell>{range.payterm || "7/1"}</TableCell>
                              <TableCell className="font-mono text-green-600 dark:text-green-400">{range.payout || "0.00"}</TableCell>
                              <TableCell className="font-mono text-amber-600 dark:text-amber-400">{(range as any).agentPayout || "0.00"}</TableCell>
                              <TableCell>{range.cliList || "-"}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Badge variant="default" className="text-xs">{totalCount}</Badge>
                                  <Badge variant="secondary" className="text-xs">{freeCount}</Badge>
                                </div>
                              </TableCell>
                              <TableCell>
                                <button
                                  onClick={() => setRangeLimitDialog({ open: true, range, value: String((range as any).rangeMsgLimit ?? 0) })}
                                  className="flex items-center gap-1.5 text-xs font-mono hover:text-orange-500 transition-colors group"
                                  title="Set message limit for this range"
                                  data-testid={`btn-range-limit-${range.id}`}
                                >
                                  <Gauge className="h-3.5 w-3.5 text-orange-400 group-hover:text-orange-500" />
                                  <span className={cn(
                                    "font-semibold",
                                    (range as any).rangeMsgLimit > 0 ? "text-orange-600 dark:text-orange-400" : "text-muted-foreground"
                                  )}>
                                    {(range as any).rangeMsgLimit > 0 ? (range as any).rangeMsgLimit : "∞"}
                                  </span>
                                </button>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      setAddNumbersRange(range);
                                      setAddNumbersText("");
                                      setAddNumbersDialogOpen(true);
                                    }}
                                    title="Add Numbers"
                                    data-testid={`button-add-numbers-${range.id}`}
                                  >
                                    <Phone className="h-4 w-4 text-emerald-500" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditRange(range)}
                                    data-testid={`button-edit-range-${range.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  {/* ✅ زر جديد لحذف الأرقام فقط */}
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      const rangeNums = smsNumbers.filter(n => n.rangeId === range.id);
                                      const initVals: Record<string, string> = {};
                                      rangeNums.forEach(n => { initVals[n.id] = String((n as any).numberMsgLimit ?? 0); });
                                      setNumberLimitValues(initVals);
                                      setNumberLimitDialog({ open: true, range });
                                    }}
                                    title="Set per-number message limits"
                                    data-testid={`button-number-limits-${range.id}`}
                                  >
                                    <Hash className="h-4 w-4 text-violet-500" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteNumbers(range)}
                                    title="Delete Numbers Only"
                                    data-testid={`button-delete-numbers-${range.id}`}
                                  >
                                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      if (confirm("Are you sure you want to delete this entire range?")) {
                                        deleteRangeMutation.mutate(range.id);
                                      }
                                    }}
                                    disabled={deleteRangeMutation.isPending}
                                    data-testid={`button-delete-range-${range.id}`}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Dialog for Adding Numbers */}
            <Dialog open={addNumbersDialogOpen} onOpenChange={(open) => { setAddNumbersDialogOpen(open); if (!open) { setAddNumbersRange(null); setAddNumbersText(""); } }}>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Phone className="h-5 w-5 text-emerald-500" />
                    Add Numbers to "{addNumbersRange?.name}"
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Enter phone numbers below, one per line. You can also separate them with commas or semicolons.
                  </p>
                  <Textarea
                    placeholder={"447911123456\n447911123457\n447911123458"}
                    value={addNumbersText}
                    onChange={(e) => setAddNumbersText(e.target.value)}
                    rows={8}
                    className="font-mono text-sm"
                    data-testid="textarea-add-numbers"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {addNumbersText.split(/[\n,;]+/).map(n => n.trim()).filter(n => n.length > 0).length} number(s)
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => setAddNumbersDialogOpen(false)} data-testid="button-cancel-add-numbers">
                        Cancel
                      </Button>
                      <Button
                        onClick={() => {
                          if (addNumbersRange) {
                            addNumbersToRangeMutation.mutate({ rangeId: addNumbersRange.id, numbersText: addNumbersText });
                          }
                        }}
                        disabled={addNumbersToRangeMutation.isPending || !addNumbersText.trim()}
                        data-testid="button-confirm-add-numbers"
                      >
                        {addNumbersToRangeMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin ltr:mr-2 rtl:ml-2" />
                        ) : (
                          <Plus className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                        )}
                        Add Numbers
                      </Button>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* ✅ Dialog جديد لحذف الأرقام فقط */}
            <Dialog open={deleteNumbersDialogOpen} onOpenChange={setDeleteNumbersDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-orange-600">
                    <AlertTriangle className="h-5 w-5" />
                    Delete All Numbers
                  </DialogTitle>
                  <DialogDescription>
                    Are you sure you want to delete all numbers in range "{deleteNumbersRange?.name}"?
                    This action cannot be undone. The range itself will remain.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <p className="text-sm font-medium">
                    Numbers to delete: <span className="text-orange-600 font-bold">
                      {deleteNumbersRange ? smsNumbers.filter(n => n.rangeId === deleteNumbersRange.id).length : 0}
                    </span>
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="confirm">Type <span className="font-bold">DELETE</span> to confirm</Label>
                    <Input
                      id="confirm"
                      value={deleteNumbersConfirm}
                      onChange={(e) => setDeleteNumbersConfirm(e.target.value)}
                      placeholder="DELETE"
                      className="font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => {
                    setDeleteNumbersDialogOpen(false);
                    setDeleteNumbersRange(null);
                    setDeleteNumbersConfirm("");
                  }}>
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={confirmDeleteNumbers}
                    disabled={deleteNumbersConfirm.toUpperCase() !== "DELETE" || deleteRangeNumbersMutation.isPending}
                  >
                    {deleteRangeNumbersMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Trash2 className="h-4 w-4 mr-2" />
                    )}
                    Delete Numbers
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </TabsContent>

          <TabsContent value="users" className="mt-6">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-row items-center justify-between gap-4 flex-wrap">
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Users with Numbers
                  </CardTitle>
                  <div className="relative min-w-[220px]">
                    <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by username or name..."
                      value={searchUsers}
                      onChange={(e) => setSearchUsers(e.target.value)}
                      className="ltr:pl-10 rtl:pr-10"
                      data-testid="input-search-users"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {t("loading")}
                  </div>
                ) : filteredUsersWithNumbers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {searchUsers.trim() ? "No users match your search" : "No users with assigned numbers"}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-8"></TableHead>
                          <TableHead>Username</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Numbers</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredUsersWithNumbers.map((u) => {
                          const isExpanded = expandedUserId === u.id;
                          const rangeGroups = u.numbers.reduce<Record<string, { rangeId: string; rangeName: string; count: number }>>((acc, num) => {
                            const rId = num.rangeId || "unassigned";
                            if (!acc[rId]) {
                              const range = smsRanges.find(r => r.id === rId);
                              acc[rId] = { rangeId: rId, rangeName: range?.name || "Unassigned", count: 0 };
                            }
                            acc[rId].count++;
                            return acc;
                          }, {});
                          const rangeList = Object.values(rangeGroups);

                          return (
                            <Fragment key={u.id}>
                              <TableRow
                                className="cursor-pointer hover-elevate"
                                onClick={() => setExpandedUserId(isExpanded ? null : u.id)}
                                data-testid={`row-user-${u.id}`}
                              >
                                <TableCell>
                                  {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                </TableCell>
                                <TableCell className="font-medium">{u.username || "-"}</TableCell>
                                <TableCell>{u.firstName} {u.secondName}</TableCell>
                                <TableCell>
                                  <Badge variant="secondary">{u.numberCount}</Badge>
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      reclaimNumbersMutation.mutate({ userId: u.id });
                                    }}
                                    disabled={reclaimNumbersMutation.isPending}
                                    data-testid={`button-reclaim-all-${u.id}`}
                                  >
                                    <RotateCcw className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                                    Reclaim All
                                  </Button>
                                </TableCell>
                              </TableRow>
                              {isExpanded && (
                                <TableRow key={`${u.id}-detail`}>
                                  <TableCell colSpan={5} className="p-0">
                                    <div className="bg-muted/30 p-4">
                                      <p className="text-sm font-medium mb-3">Ranges for {u.username || u.firstName}</p>
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Range</TableHead>
                                            <TableHead>Numbers</TableHead>
                                            <TableHead>Actions</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {rangeList.map((rg) => (
                                            <TableRow key={rg.rangeId} data-testid={`row-user-range-${u.id}-${rg.rangeId}`}>
                                              <TableCell className="font-medium">{rg.rangeName}</TableCell>
                                              <TableCell>
                                                <Badge variant="secondary">{rg.count}</Badge>
                                              </TableCell>
                                              <TableCell>
                                                <Button
                                                  variant="outline"
                                                  size="sm"
                                                  onClick={() => reclaimNumbersMutation.mutate({ userId: u.id, rangeId: rg.rangeId })}
                                                  disabled={reclaimNumbersMutation.isPending}
                                                  data-testid={`button-reclaim-range-${u.id}-${rg.rangeId}`}
                                                >
                                                  <RotateCcw className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                                                  Reclaim
                                                </Button>
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )}
                            </Fragment>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Dialog for Adding/Editing Range */}
        <Dialog open={rangeDialogOpen} onOpenChange={(open) => { setRangeDialogOpen(open); if (!open) { setEditingRange(null); rangeForm.reset(); } }}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingRange ? "Edit Range" : "Add New Range"}</DialogTitle>
            </DialogHeader>
            <Form {...rangeForm}>
              <form onSubmit={rangeForm.handleSubmit(handleRangeSubmit)}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-6">
                  <div className="space-y-4">
                    <FormField
                      control={rangeForm.control}
                      name="provider"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Select Provider</FormLabel>
                          <FormControl>
                            <Input placeholder="Choose Provider" {...field} data-testid="input-range-provider" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Range Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Dummy Name" {...field} data-testid="input-range-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="prefix"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Range Prefix</FormLabel>
                          <FormControl>
                            <Input placeholder="93147" {...field} data-testid="input-range-prefix" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="payterm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Term</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-payterm">
                                <SelectValue placeholder="Choose Term" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {PAYTERM_OPTIONS.map((term) => (
                                <SelectItem key={term} value={term}>{term}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="currency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Currency</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-currency">
                                <SelectValue placeholder="Choose Currency" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="USD">USD</SelectItem>
                              <SelectItem value="EUR">EUR</SelectItem>
                              <SelectItem value="GBP">GBP</SelectItem>
                              <SelectItem value="EGP">EGP</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="space-y-4">
                    <FormField
                      control={rangeForm.control}
                      name="payout"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Payout</FormLabel>
                          <FormControl>
                            <Input placeholder="0" {...field} data-testid="input-payout" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="agentPayout"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Agent Payout</FormLabel>
                          <FormControl>
                            <Input placeholder="0" {...field} data-testid="input-agent-payout" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium mb-1">Limits : You can set 0 for No Limit</p>
                      <FormField
                        control={rangeForm.control}
                        name="maxSmsLimitDay"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Max SMS Limit/Day</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="0"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                data-testid="input-max-sms-limit"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={rangeForm.control}
                        name="maxSmsLimitWeek"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Max SMS Limit/Week</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="0"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                data-testid="input-max-sms-limit-week"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={rangeForm.control}
                      name="testNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Test Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Test number" {...field} data-testid="input-test-number" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="memoText"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Memo Text</FormLabel>
                          <FormControl>
                            <Input placeholder="No Payout for UK CLI" {...field} data-testid="input-memo-text" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rangeForm.control}
                      name="cliList"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>CLI Limits List</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-cli-limits">
                                <SelectValue placeholder="None" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {CLI_LIMITS_OPTIONS.map((opt) => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-medium">Payouts by Payterm (Optional)</p>
                    {([
                      { key: "payout_1_1" as const, label: "(1/1)" },
                      { key: "payout_7_1" as const, label: "(7/1)" },
                      { key: "payout_7_7" as const, label: "(7/7)" },
                      { key: "payout_15_15" as const, label: "(15/15)" },
                      { key: "payout_15_30" as const, label: "(15/30)" },
                      { key: "payout_30_15" as const, label: "(30/15)" },
                      { key: "payout_30_30" as const, label: "(30/30)" },
                      { key: "payout_30_45" as const, label: "(30/45)" },
                      { key: "payout_30_60" as const, label: "(30/60)" },
                    ]).map(({ key, label }) => (
                      <FormField
                        key={key}
                        control={rangeForm.control}
                        name={key}
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-3">
                            <FormLabel className="min-w-[60px] mb-0 text-xs text-muted-foreground">{label}</FormLabel>
                            <FormControl>
                              <Input placeholder="0" className="h-8" {...field} data-testid={`input-${key}`} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </div>

                {!editingRange && (
                  <div className="mt-4">
                    <FormField
                      control={rangeForm.control}
                      name="phoneNumbers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Numbers (one per line)</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder={"+1234567890\n+0987654321\n..."}
                              rows={3}
                              {...field}
                              data-testid="input-phone-numbers"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 mt-6">
                  <Button type="button" variant="outline" onClick={() => { setRangeDialogOpen(false); setEditingRange(null); rangeForm.reset(); }} data-testid="button-close-range">
                    Close
                  </Button>
                  <Button type="submit" disabled={createRangeMutation.isPending || updateRangeMutation.isPending} data-testid="button-submit-range">
                    {(createRangeMutation.isPending || updateRangeMutation.isPending) ? <Loader2 className="h-4 w-4 animate-spin" /> : editingRange ? "Update" : "Add"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        {/* ===== Range Msg Limit Dialog ===== */}
        <Dialog open={rangeLimitDialog.open} onOpenChange={(open) => { if (!open) setRangeLimitDialog({ open: false, range: null, value: "" }); }}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gauge className="h-5 w-5 text-orange-500" />
                Set Range Message Limit
              </DialogTitle>
            </DialogHeader>
            <div className="py-3 space-y-4">
              <p className="text-sm text-muted-foreground">
                Range: <span className="font-semibold text-foreground">{rangeLimitDialog.range?.name}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Set the maximum total messages this range can receive. When reached, the range will be deactivated. Enter <strong>0</strong> for unlimited.
              </p>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={0}
                  value={rangeLimitDialog.value}
                  onChange={(e) => setRangeLimitDialog(prev => ({ ...prev, value: e.target.value }))}
                  placeholder="0 = unlimited"
                  className="font-mono"
                  data-testid="input-range-limit"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRangeLimitDialog({ open: false, range: null, value: "" })}>Cancel</Button>
              <Button
                onClick={() => {
                  if (rangeLimitDialog.range) {
                    setRangeLimitMutation.mutate({ rangeId: rangeLimitDialog.range.id, limit: parseInt(rangeLimitDialog.value) || 0 });
                  }
                }}
                disabled={setRangeLimitMutation.isPending}
                className="bg-orange-600 hover:bg-orange-700"
                data-testid="button-save-range-limit"
              >
                {setRangeLimitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Limit"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ===== Per-Number Msg Limit Dialog ===== */}
        <Dialog open={numberLimitDialog.open} onOpenChange={(open) => { if (!open) { setNumberLimitDialog({ open: false, range: null }); setBulkSelectedIds(new Set()); setBulkLimitValue("0"); } }}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Hash className="h-5 w-5 text-violet-500" />
                Per-Number Message Limits — {numberLimitDialog.range?.name}
              </DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground mb-3">
              Set message limit per individual number. When a number hits its limit, it will be permanently deleted. Enter <strong>0</strong> for unlimited.
            </p>

            {numberLimitDialog.range && (() => {
              const rangeNums = smsNumbers.filter(n => n.rangeId === numberLimitDialog.range!.id);
              if (rangeNums.length === 0) {
                return <p className="text-sm text-center py-6 text-muted-foreground">No numbers in this range.</p>;
              }
              const allSelected = rangeNums.length > 0 && rangeNums.every(n => bulkSelectedIds.has(n.id));
              const someSelected = rangeNums.some(n => bulkSelectedIds.has(n.id));
              return (
                <>
                  {/* ── Bulk Set Section ── */}
                  <div className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30 p-3 mb-4 space-y-3">
                    <p className="text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Bulk Set</p>

                    {/* Select All + numbers checkboxes */}
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                        <input
                          type="checkbox"
                          className="accent-violet-600 h-3.5 w-3.5"
                          checked={allSelected}
                          ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setBulkSelectedIds(new Set(rangeNums.map(n => n.id)));
                            } else {
                              setBulkSelectedIds(new Set());
                            }
                          }}
                          data-testid="checkbox-select-all-numbers"
                        />
                        <span className="text-xs font-medium text-violet-700 dark:text-violet-300">Select All ({rangeNums.length})</span>
                      </label>
                      {rangeNums.map((num) => (
                        <label key={num.id} className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                          <input
                            type="checkbox"
                            className="accent-violet-600 h-3.5 w-3.5"
                            checked={bulkSelectedIds.has(num.id)}
                            onChange={(e) => {
                              setBulkSelectedIds(prev => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(num.id);
                                else next.delete(num.id);
                                return next;
                              });
                            }}
                            data-testid={`checkbox-bulk-num-${num.id}`}
                          />
                          <span className="font-mono text-xs text-foreground">{num.number}</span>
                        </label>
                      ))}
                    </div>

                    {/* Limit input + Set button */}
                    <div className="flex items-center gap-2 pt-1">
                      <Input
                        type="number"
                        min={0}
                        value={bulkLimitValue}
                        onChange={(e) => setBulkLimitValue(e.target.value)}
                        className="font-mono text-sm h-8 flex-1"
                        placeholder="0 = unlimited"
                        data-testid="input-bulk-limit"
                      />
                      <Button
                        size="sm"
                        className="h-8 px-4 bg-violet-600 hover:bg-violet-700 text-white"
                        disabled={bulkSelectedIds.size === 0 || setBulkNumberLimitMutation.isPending}
                        onClick={() => {
                          setBulkNumberLimitMutation.mutate({
                            ids: Array.from(bulkSelectedIds),
                            limit: parseInt(bulkLimitValue) || 0,
                          });
                        }}
                        data-testid="button-bulk-set-limit"
                      >
                        {setBulkNumberLimitMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : `Set (${bulkSelectedIds.size})`}
                      </Button>
                    </div>
                  </div>

                  {/* ── Per-Number rows ── */}
                  <div className="space-y-2">
                    {rangeNums.map((num) => (
                      <div key={num.id} className="flex items-center gap-3 py-1.5 border-b last:border-0">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="font-mono text-sm flex-1">{num.number}</span>
                        <span className="text-xs text-muted-foreground w-16 text-right">
                          Current: <span className={cn("font-semibold", (num as any).numberMsgLimit > 0 ? "text-violet-600" : "")}>
                            {(num as any).numberMsgLimit > 0 ? (num as any).numberMsgLimit : "∞"}
                          </span>
                        </span>
                        <Input
                          type="number"
                          min={0}
                          value={numberLimitValues[num.id] ?? "0"}
                          onChange={(e) => setNumberLimitValues(prev => ({ ...prev, [num.id]: e.target.value }))}
                          className="w-24 font-mono text-sm h-7 px-2"
                          placeholder="0=∞"
                          data-testid={`input-num-limit-${num.id}`}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => setNumberLimitMutation.mutate({ numberId: num.id, limit: parseInt(numberLimitValues[num.id] || "0") || 0 })}
                          disabled={setNumberLimitMutation.isPending}
                          data-testid={`button-save-num-limit-${num.id}`}
                        >
                          Set
                        </Button>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
            <div className="flex justify-end mt-3">
              <Button variant="outline" onClick={() => { setNumberLimitDialog({ open: false, range: null }); setBulkSelectedIds(new Set()); setBulkLimitValue("0"); }}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>

      </motion.div>
    </MainLayout>
  );
}
