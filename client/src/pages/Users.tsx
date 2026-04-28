import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Users, UserPlus, Loader2, Shield, Check, Eye, Pencil, Trash2, Search, Copy, FileSpreadsheet, FileText, Printer, Download, CheckCircle2, Coins, Wallet } from "lucide-react";

const countries = [
  "Afghanistan", "Albania", "Algeria", "Argentina", "Australia", "Austria", "Bahrain", "Bangladesh",
  "Belgium", "Brazil", "Canada", "China", "Colombia", "Denmark", "Egypt", "Finland", "France",
  "Germany", "Greece", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Japan",
  "Jordan", "Kenya", "Kuwait", "Lebanon", "Libya", "Malaysia", "Mexico", "Morocco", "Netherlands",
  "New Zealand", "Nigeria", "Norway", "Oman", "Pakistan", "Palestine", "Philippines", "Poland",
  "Portugal", "Qatar", "Romania", "Russia", "Saudi Arabia", "Singapore", "South Africa", "South Korea",
  "Spain", "Sudan", "Sweden", "Switzerland", "Syria", "Thailand", "Tunisia", "Turkey", "UAE",
  "Ukraine", "United Kingdom", "United States", "Vietnam", "Yemen"
];

const createAgentSchema = z.object({
  manager: z.string().optional(),
  username: z.string().min(6, "Minimum 6 characters"),
  password: z.string().min(6, "Minimum 6 characters"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  skypeId: z.string().optional(),
  contact: z.string().optional(),
  firstName: z.string().optional(),
  secondName: z.string().optional(),
  companyName: z.string().optional(),
  address: z.string().optional(),
  country: z.string().optional(),
  scrubPercent: z.number().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
  emailActive: z.boolean().default(true),
  role: z.string().default("agent"),
  smsDeliveryVia: z.string().default("HTTP"),
  httpDeliveryUrl: z.string().optional(),
  webhookUrl: z.string().optional(),
});

const editAgentSchema = createAgentSchema.extend({
  password: z.string().optional(),
});

type CreateAgentForm = z.infer<typeof createAgentSchema>;
type EditAgentForm = z.infer<typeof editAgentSchema>;

interface UserData {
  id: string;
  firstName: string;
  secondName: string | null;
  email: string;
  role: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
  username: string | null;
  contact: string | null;
  skypeId: string | null;
  companyName: string | null;
  address: string | null;
  country: string | null;
  scrubPercent: number | null;
  usdBalance: string | null;
  eurBalance: string | null;
  gbpBalance: string | null;
  egpBalance: string | null;
  smsDeliveryVia: string | null;
  httpDeliveryUrl: string | null;
  emailActive: boolean | null;
  verified: boolean | null;
  bindStatus: string | null;
  manager: string | null;
  uniqueCode: string | null;
  webhookUrl: string | null;
}

export default function UsersPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isRechargeDialogOpen, setIsRechargeDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [rechargeAmount, setRechargeAmount] = useState("");
  const [rechargeCurrency, setRechargeCurrency] = useState("USD");
  const [recordsPerPage, setRecordsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, recordsPerPage]);

  const { data: users, isLoading } = useQuery<UserData[]>({
    queryKey: ["/api/admin/all-users", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/all-users?adminId=${user?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
    enabled: !!user?.id && (user?.role === "admin" || user?.role === "tester"),
  });

  const addForm = useForm<CreateAgentForm>({
    resolver: zodResolver(createAgentSchema),
    defaultValues: {
      scrubPercent: 0,
      isActive: true,
      emailActive: true,
      role: "agent",
      smsDeliveryVia: "HTTP",
      httpDeliveryUrl: "",
      webhookUrl: "",
    },
  });

  const editForm = useForm<EditAgentForm>({
    resolver: zodResolver(editAgentSchema),
    defaultValues: {
      manager: "None",
      username: "",
      password: "",
      email: "",
      skypeId: "",
      contact: "",
      firstName: "",
      secondName: "",
      companyName: "",
      address: "",
      country: "Afghanistan",
      scrubPercent: 0,
      isActive: true,
      emailActive: true,
      role: "agent",
      smsDeliveryVia: "HTTP",
      httpDeliveryUrl: "",
      webhookUrl: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateAgentForm) => {
      return apiRequest("POST", "/api/admin/users", {
        ...data,
        role: "agent",
        createdBy: user?.id,
      });
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("agentCreated") });
      addForm.reset();
      setIsAddDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: EditAgentForm & { id: string }) => {
      const { id, ...rest } = data;
      return apiRequest("PUT", `/api/admin/users/${id}`, { ...rest, adminId: user?.id });
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("agentUpdated") });
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/users/${id}?adminId=${user?.id}`, undefined);
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("agentDeleted") });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      return apiRequest("POST", "/api/admin/users/bulk-delete", { adminId: user?.id, ids });
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("agentsDeleted") });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    },
  });

  const rechargeMutation = useMutation({
    mutationFn: async (data: { id: string; amount: string; currency: string }) => {
      return apiRequest("POST", `/api/admin/users/${data.id}/balance`, data);
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("balanceUpdated") });
      setIsRechargeDialogOpen(false);
      setRechargeAmount("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    },
  });

  // ✅ الكود المعدل - إضافة التحقق من القيم null قبل استخدام toLowerCase
  // وإظهار الـ tester للآدمن
  const filteredUsers = users?.filter((u) => {
    // Only exclude sub_admin and other admins from this list
    if (u.role === "sub_admin" || u.role === "admin") return false;
    
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      (u.username && u.username.toLowerCase().includes(query)) ||
      (u.firstName && u.firstName.toLowerCase().includes(query)) ||
      (u.email && u.email.toLowerCase().includes(query)) ||
      (u.contact && u.contact.toLowerCase().includes(query)) ||
      (u.skypeId && u.skypeId.toLowerCase().includes(query)) ||
      (u.role && u.role.toLowerCase().includes(query))
    );
  }) || [];

  const handleSelectAll = (checked: boolean | "indeterminate") => {
    if (checked === true) {
      setSelectedUsers(filteredUsers.map((u) => u.id));
    } else {
      setSelectedUsers([]);
    }
  };

  const handleSelectUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers([...selectedUsers, userId]);
    } else {
      setSelectedUsers(selectedUsers.filter((id) => id !== userId));
    }
  };

  const handleView = (u: UserData) => {
    setSelectedUser(u);
    setIsViewDialogOpen(true);
  };

  const handleRecharge = (u: UserData) => {
    setSelectedUser(u);
    setRechargeAmount("");
    setRechargeCurrency("USD");
    setIsRechargeDialogOpen(true);
  };

  const handleEdit = (u: UserData) => {
    setSelectedUser(u);
    editForm.reset({
      manager: u.manager || "None",
      username: u.username || "",
      password: "",
      email: u.email,
      skypeId: u.skypeId || "",
      contact: u.contact || "",
      firstName: u.firstName,
      secondName: u.secondName || "",
      companyName: u.companyName || "",
      address: u.address || "",
      country: u.country || "Afghanistan",
      scrubPercent: u.scrubPercent || 0,
      isActive: u.isActive ?? true,
      emailActive: u.emailActive ?? true,
      role: u.role || "agent",
      smsDeliveryVia: u.smsDeliveryVia || "HTTP",
      httpDeliveryUrl: u.httpDeliveryUrl || "",
      webhookUrl: u.webhookUrl || "",
    });
    setIsEditDialogOpen(true);
  };

  const escapeCsvValue = (val: string | number) => {
    const str = String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const exportToCsv = () => {
    const headers = ["Manager", "Username", "Name", "Email", "Contact", "Skype", "Active", "Verified", "DLR By", "Bind Status", "Scrub%"];
    const rows = filteredUsers.map((u) => [
      escapeCsvValue(u.manager || "None"),
      escapeCsvValue(u.username || ""),
      escapeCsvValue(`${u.firstName} ${u.secondName || ""}`),
      escapeCsvValue(u.email),
      escapeCsvValue(u.contact || ""),
      escapeCsvValue(u.skypeId || ""),
      u.isActive ? "Yes" : "No",
      u.verified ? "Yes" : "No",
      u.smsDeliveryVia || "HTTP",
      u.bindStatus || "HTTP",
      u.scrubPercent || 0,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agents.csv";
    a.click();
  };

  const exportToExcel = () => {
    const headers = ["Manager", "Username", "Name", "Email", "Contact", "Skype", "Active", "Verified", "DLR By", "Bind Status", "Scrub%"];
    const rows = filteredUsers.map((u) => [
      u.manager || "None",
      u.username || "",
      `${u.firstName} ${u.secondName || ""}`,
      u.email,
      u.contact || "",
      u.skypeId || "",
      u.isActive ? "Yes" : "No",
      u.verified ? "Yes" : "No",
      u.smsDeliveryVia || "HTTP",
      u.bindStatus || "HTTP",
      u.scrubPercent || 0,
    ]);
    const tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"/></head><body><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
    const blob = new Blob(["\uFEFF" + tableHtml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agents.xls";
    a.click();
  };

  const copyToClipboard = () => {
    const headers = ["Manager", "Username", "Name", "Email", "Contact", "Skype", "Active", "Verified", "DLR By", "Bind Status", "Scrub%"];
    const rows = filteredUsers.map((u) => [
      u.manager || "None",
      u.username || "",
      `${u.firstName} ${u.secondName || ""}`,
      u.email,
      u.contact || "",
      u.skypeId || "",
      u.isActive ? "Yes" : "No",
      u.verified ? "Yes" : "No",
      u.smsDeliveryVia || "HTTP",
      u.bindStatus || "HTTP",
      u.scrubPercent || 0,
    ]);
    const text = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: t("success"), description: t("copiedToClipboard") });
  };

  if (user?.role !== "admin" && user?.role !== "tester") {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Card className="w-full max-w-md">
            <CardContent className="pt-6 text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">{t("adminAccessRequired")}</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Users className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("manageAgents")}</h1>
            <p className="text-xs text-muted-foreground">Manage users, agents &amp; accounts</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg overflow-hidden border border-border/50">
                  <Button
                    onClick={() => setIsAddDialogOpen(true)}
                    className="h-9 rounded-none bg-primary hover:bg-primary/90 border-r border-primary/40 px-3"
                    data-testid="button-add-agent"
                    size="sm"
                  >
                    <UserPlus className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        className="h-9 rounded-none px-3"
                        disabled={selectedUsers.length === 0}
                        data-testid="button-bulk-delete"
                        size="sm"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("confirmDelete")}</AlertDialogTitle>
                        <AlertDialogDescription>{t("deleteSelectedAgentsConfirm")}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => bulkDeleteMutation.mutate(selectedUsers)}>{t("delete")}</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{t("search")}:</span>
                  <div className="relative">
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-8 w-48 bg-background border-muted-foreground/20"
                      data-testid="input-search"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button size="sm" variant="outline" onClick={copyToClipboard} data-testid="button-copy">
                <Copy className="h-4 w-4 mr-1" /> {t("copy")}
              </Button>
              <Button size="sm" variant="outline" onClick={exportToCsv} data-testid="button-csv">
                <FileSpreadsheet className="h-4 w-4 mr-1" /> CSV
              </Button>
              <Button size="sm" variant="outline" onClick={exportToExcel} data-testid="button-excel">
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()} data-testid="button-print">
                <Printer className="h-4 w-4 mr-1" /> {t("print")}
              </Button>
              <Select value={String(recordsPerPage)} onValueChange={(v) => setRecordsPerPage(Number(v))}>
                <SelectTrigger className="w-24 h-8" data-testid="select-records">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : (
              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-10">
                        <Checkbox
                          checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                          onCheckedChange={handleSelectAll}
                          data-testid="checkbox-select-all"
                        />
                      </TableHead>
                      <TableHead>{t("manager")}</TableHead>
                      <TableHead>{t("username")}</TableHead>
                      <TableHead>{t("role")}</TableHead>
                      <TableHead>{t("uniqueCode")}</TableHead>
                      <TableHead>{t("name")}</TableHead>
                      <TableHead>{t("email")}</TableHead>
                      <TableHead>{t("contact")}</TableHead>
                      <TableHead>{t("skype")}</TableHead>
                      <TableHead>{t("active")}</TableHead>
                      <TableHead>{t("verified")}</TableHead>
                      <TableHead>{t("dlrBy")}</TableHead>
                      <TableHead>{t("bindStatus")}</TableHead>
                      <TableHead>{t("scrubPercent")}</TableHead>
                      <TableHead>{t("action")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage).map((u) => (
                      <TableRow key={u.id} className="hover:bg-muted/30">
                        <TableCell>
                          <Checkbox
                            checked={selectedUsers.includes(u.id)}
                            onCheckedChange={(checked) => handleSelectUser(u.id, !!checked)}
                            data-testid={`checkbox-user-${u.id}`}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{u.manager || "None"}</TableCell>
                        <TableCell className="whitespace-nowrap font-medium">{u.username || "-"}</TableCell>
                        <TableCell>
                          <Badge variant={u.role === 'tester' ? 'default' : 'outline'} className="capitalize">
                            {u.role || "agent"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-xs bg-primary/10 px-2 py-1 rounded whitespace-nowrap">
                            {u.uniqueCode || "-"}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{u.firstName} {u.secondName}</TableCell>
                        <TableCell className="whitespace-nowrap">{u.email}</TableCell>
                        <TableCell className="whitespace-nowrap">{u.contact || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">{u.skypeId || "-"}</TableCell>
                        <TableCell>
                          {u.isActive && <Check className="h-4 w-4 text-green-600" />}
                        </TableCell>
                        <TableCell>
                          {u.verified && <Check className="h-4 w-4 text-green-600" />}
                        </TableCell>
                        <TableCell>{u.smsDeliveryVia || "HTTP"}</TableCell>
                        <TableCell>{u.bindStatus || "HTTP"}</TableCell>
                        <TableCell>{u.scrubPercent || 0}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button size="icon" className="bg-blue-500 text-white" onClick={() => handleView(u)} data-testid={`button-view-${u.id}`}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button size="icon" className="bg-emerald-500 text-white" onClick={() => handleRecharge(u)} title={t("recharge")}>
                              <Coins className="h-4 w-4" />
                            </Button>
                            <Button size="icon" className="bg-orange-500 text-white" onClick={() => handleEdit(u)} data-testid={`button-edit-${u.id}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="icon" variant="destructive" data-testid={`button-delete-${u.id}`}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>{t("confirmDelete")}</AlertDialogTitle>
                                  <AlertDialogDescription>{t("deleteAgentConfirm")}</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => deleteMutation.mutate(u.id)}>{t("delete")}</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredUsers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={14} className="text-center py-8 text-muted-foreground">
                          {t("noData")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {!isLoading && filteredUsers.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="text-sm text-muted-foreground" data-testid="text-pagination-info">
                  {t("showing")} {Math.min((currentPage - 1) * recordsPerPage + 1, filteredUsers.length)}-{Math.min(currentPage * recordsPerPage, filteredUsers.length)} of {filteredUsers.length}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    data-testid="button-prev-page"
                  >
                    {t("previous")}
                  </Button>
                  <span className="text-sm font-medium" data-testid="text-current-page">
                    {currentPage} / {Math.max(1, Math.ceil(filteredUsers.length / recordsPerPage))}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage >= Math.ceil(filteredUsers.length / recordsPerPage)}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    data-testid="button-next-page"
                  >
                    {t("next")}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("addNewAgent")}</DialogTitle>
              <DialogDescription>{t("fillAgentDetails")}</DialogDescription>
            </DialogHeader>
            <Form {...addForm}>
              <form onSubmit={addForm.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField control={addForm.control} name="manager" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("manager")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-manager"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="None">None</SelectItem>
                          {users?.filter((u) => u.role !== "tester" && u.role !== "admin").map((u) => (
                            <SelectItem key={u.id} value={u.username || u.id}>{u.username || u.firstName || u.id}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="firstName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("name")}</FormLabel>
                      <FormControl><Input placeholder="Agent Name" {...field} data-testid="input-agent-name" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="secondName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("secondName")}</FormLabel>
                      <FormControl><Input placeholder="Second Name" {...field} data-testid="input-second-name" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("username")} <span className="text-destructive">*</span></FormLabel>
                      <FormControl><Input placeholder="Minimum 6 Characters" {...field} data-testid="input-username" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="companyName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("companyName")}</FormLabel>
                      <FormControl><Input placeholder="Company Name" {...field} data-testid="input-company" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("password")} <span className="text-destructive">*</span></FormLabel>
                      <FormControl><Input type="password" placeholder="Minimum 6 Characters" {...field} data-testid="input-password" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="address" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("address")}</FormLabel>
                      <FormControl><Input placeholder="Address" {...field} data-testid="input-address" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div></div>
                  <FormField control={addForm.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("email")}</FormLabel>
                      <FormControl><Input type="email" placeholder="abc@xyz.com" {...field} data-testid="input-email" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="country" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("country")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-country"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {countries.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div className="flex items-center gap-4 pt-6">
                    <FormField control={addForm.control} name="isActive" render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} data-testid="checkbox-active" /></FormControl>
                        <FormLabel className="m-0">{t("active")}</FormLabel>
                      </FormItem>
                    )} />
                    <FormField control={addForm.control} name="emailActive" render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} data-testid="checkbox-email-active" /></FormControl>
                        <FormLabel className="m-0">{t("emailActive")}</FormLabel>
                      </FormItem>
                    )} />
                  </div>
                  <FormField control={addForm.control} name="skypeId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("skypeId")}</FormLabel>
                      <FormControl><Input placeholder="Skype ID" {...field} data-testid="input-skype" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="scrubPercent" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("scrubPercent")}</FormLabel>
                      <FormControl><Input type="number" min={0} max={100} {...field} onChange={(e) => field.onChange(Number(e.target.value))} data-testid="input-scrub" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div></div>
                  <FormField control={addForm.control} name="contact" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("contactNo")}</FormLabel>
                      <FormControl><Input placeholder="441768499506" {...field} data-testid="input-contact" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={addForm.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("role")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="tester">Tester</SelectItem>
                          <SelectItem value="sub_admin">Sub Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>{t("close")}</Button>
                  <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-add">
                    {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("add")}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("editAgent")}</DialogTitle>
              <DialogDescription>{t("updateAgentDetails")}</DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit((data) => selectedUser && updateMutation.mutate({ ...data, id: selectedUser.id }))} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField control={editForm.control} name="manager" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("manager")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="None">None</SelectItem>
                          {users?.filter((u) => u.role !== "tester" && u.role !== "admin").map((u) => (
                            <SelectItem key={u.id} value={u.username || u.id}>{u.username || u.firstName || u.id}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="firstName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("name")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="secondName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("secondName")}</FormLabel>
                      <FormControl><Input placeholder="Second Name" {...field} data-testid="input-edit-second-name" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("username")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="companyName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("companyName")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("password")} ({t("fillOnlyToChange")})</FormLabel>
                      <FormControl><Input type="password" placeholder={t("enterOnlyToUpdate")} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="address" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("address")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div></div>
                  <FormField control={editForm.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("email")}</FormLabel>
                      <FormControl><Input type="email" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="country" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("country")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {countries.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div className="flex items-center gap-4 pt-6">
                    <FormField control={editForm.control} name="isActive" render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                        <FormLabel className="m-0">{t("active")}</FormLabel>
                      </FormItem>
                    )} />
                    <FormField control={editForm.control} name="emailActive" render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                        <FormLabel className="m-0">{t("emailActive")}</FormLabel>
                      </FormItem>
                    )} />
                  </div>
                  <FormField control={editForm.control} name="skypeId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("skypeId")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="scrubPercent" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("scrubPercent")}</FormLabel>
                      <FormControl><Input type="number" min={0} max={100} {...field} onChange={(e) => field.onChange(Number(e.target.value))} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div></div>
                  <FormField control={editForm.control} name="contact" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("contactNo")}</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={editForm.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("role")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="tester">Tester</SelectItem>
                          <SelectItem value="sub_admin">Sub Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>{t("close")}</Button>
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("update")}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t("agentDetails")}</DialogTitle>
              <DialogDescription>{t("viewAgentInfo")}</DialogDescription>
            </DialogHeader>
            {selectedUser && (
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("username")}</p>
                    <p className="font-medium">{selectedUser.username || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("uniqueCode")}</p>
                    <p className="font-mono text-sm bg-primary/10 px-2 py-1 rounded inline-block">{selectedUser.uniqueCode || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("name")}</p>
                    <p className="font-medium">{selectedUser.firstName} {selectedUser.secondName}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("usdBalance")}</p>
                    <p className="font-medium">{selectedUser.usdBalance || "0"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("email")}</p>
                    <p className="font-medium">{selectedUser.email}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("companyName")}</p>
                    <p className="font-medium">{selectedUser.companyName || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("contact")}</p>
                    <p className="font-medium">{selectedUser.contact || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("address")}</p>
                    <p className="font-medium">{selectedUser.address || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("egpBalance")}</p>
                    <p className="font-medium">{selectedUser.egpBalance || "0"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("skype")}</p>
                    <p className="font-medium">{selectedUser.skypeId || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("country")}</p>
                    <p className="font-medium">{selectedUser.country || "-"}</p>
                  </div>
                  <div></div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>{t("close")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={isRechargeDialogOpen} onOpenChange={setIsRechargeDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                {t("recharge")} - {selectedUser?.username}
              </DialogTitle>
              <DialogDescription>
                Add balance to this account. Use negative values to subtract.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{t("currency")}</Label>
                <Select value={rechargeCurrency} onValueChange={setRechargeCurrency}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EGP">EGP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("amount")}</Label>
                <div className="relative">
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(e.target.value)}
                    className="pl-8"
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">
                    {rechargeCurrency === "USD" ? "$" : "£"}
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsRechargeDialogOpen(false)}>{t("cancel")}</Button>
              <Button 
                onClick={() => selectedUser && rechargeMutation.mutate({ id: selectedUser.id, amount: rechargeAmount, currency: rechargeCurrency })}
                disabled={rechargeMutation.isPending || !rechargeAmount}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {rechargeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("recharge")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>
    </MainLayout>
  );
}
