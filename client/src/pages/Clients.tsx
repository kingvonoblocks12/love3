import { useState, useMemo } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertClientSchema } from "@shared/schema";
import type { Client } from "@shared/schema";
import {
  UserCheck, Plus, Search, Copy, FileSpreadsheet, FileText, Printer,
  Eye, Pencil, Trash2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Columns3, Loader2
} from "lucide-react";

const addClientFormSchema = insertClientSchema.extend({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().optional().default(""),
  email: z.string().email("Invalid email").optional().or(z.literal("")).default(""),
  contact: z.string().optional().default(""),
  skype: z.string().optional().default(""),
  company: z.string().optional().default(""),
  address: z.string().optional().default(""),
  country: z.string().optional().default(""),
  status: z.enum(["active", "disabled"]).default("active"),
});

const editClientFormSchema = addClientFormSchema.extend({
  password: z.string().min(6).optional().or(z.literal("")),
});

type AddClientForm = z.infer<typeof addClientFormSchema>;
type EditClientForm = z.infer<typeof editClientFormSchema>;

type ColumnKey = "username" | "name" | "email" | "contact" | "skype" | "active" | "action";

export default function ClientsPage() {
  const { t, isRTL } = useLanguage();
  const { toast } = useToast();
  const { user, isAdmin } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<string | null>(null);
  const [recordsPerPage, setRecordsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    username: true,
    name: true,
    email: true,
    contact: true,
    skype: true,
    active: true,
    action: true,
  });

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/clients?userId=${user?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!user?.id,
  });

  const addForm = useForm<AddClientForm>({
    resolver: zodResolver(addClientFormSchema),
    defaultValues: {
      username: "",
      name: "",
      email: "",
      password: "",
      contact: "",
      skype: "",
      company: "",
      address: "",
      country: "",
      balance: "0.00",
      status: "active",
    },
  });

  const editForm = useForm<EditClientForm>({
    resolver: zodResolver(editClientFormSchema),
    defaultValues: {
      username: "",
      name: "",
      email: "",
      password: "",
      contact: "",
      skype: "",
      company: "",
      address: "",
      country: "",
      balance: "0.00",
      status: "active",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: AddClientForm) => {
      return apiRequest("POST", "/api/clients", { ...data, userId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", user?.id] });
      setIsAddDialogOpen(false);
      addForm.reset();
      toast({ title: t("clientAdded") });
    },
    onError: (error: Error) => {
      toast({ title: error.message || "Failed to add client", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: EditClientForm & { id: string }) => {
      const { id, ...rest } = data;
      const updateData: any = { ...rest, userId: user?.id };
      if (!updateData.password) delete updateData.password;
      return apiRequest("PATCH", `/api/clients/${id}`, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", user?.id] });
      setIsEditDialogOpen(false);
      editForm.reset();
      toast({ title: t("clientUpdated") });
    },
    onError: (error: Error) => {
      toast({ title: error.message || "Failed to update client", variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PATCH", `/api/clients/${id}/status`, { status, userId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", user?.id] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/clients/${id}?userId=${user?.id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", user?.id] });
      toast({ title: t("clientDeleted") });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) {
        const res = await fetch(`/api/clients/${id}?userId=${user?.id}`, { method: "DELETE", credentials: "include" });
        if (!res.ok) throw new Error("Failed to delete");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", user?.id] });
      setSelectedClients([]);
      toast({ title: t("selectedClientsDeleted") });
    },
  });

  const filteredClients = useMemo(() => {
    return clients.filter(
      (client) =>
        client.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.email || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.contact || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.skype || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [clients, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / recordsPerPage));
  const paginatedClients = filteredClients.slice(
    (currentPage - 1) * recordsPerPage,
    currentPage * recordsPerPage
  );

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedClients(paginatedClients.map((c) => c.id));
    } else {
      setSelectedClients([]);
    }
  };

  const handleSelectClient = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedClients((prev) => [...prev, id]);
    } else {
      setSelectedClients((prev) => prev.filter((cId) => cId !== id));
    }
  };

  const handleOpenEdit = (client: Client) => {
    setSelectedClient(client);
    editForm.reset({
      username: client.username,
      name: client.name || "",
      email: client.email || "",
      password: "",
      contact: client.contact || "",
      skype: client.skype || "",
      company: client.company || "",
      address: client.address || "",
      country: client.country || "",
      balance: client.balance || "0.00",
      status: (client.status as "active" | "disabled") || "active",
    });
    setIsEditDialogOpen(true);
  };

  const handleOpenView = (client: Client) => {
    setSelectedClient(client);
    setIsViewDialogOpen(true);
  };

  const handleDeleteConfirm = (id: string) => {
    setClientToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const copyToClipboard = () => {
    const headers = ["Username", "Name", "Email", "Contact", "Skype", "Active"];
    const rows = filteredClients.map((c) => [
      c.username, c.name || "", c.email, c.contact || "", c.skype || "", c.status === "active" ? "Yes" : "No"
    ]);
    const text = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const exportToCsv = () => {
    const headers = ["Username", "Name", "Email", "Contact", "Skype", "Active"];
    const rows = filteredClients.map((c) => [
      c.username, c.name || "", c.email, c.contact || "", c.skype || "", c.status === "active" ? "Yes" : "No"
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "clients.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const startIndex = (currentPage - 1) * recordsPerPage;
  const endIndex = Math.min(startIndex + paginatedClients.length, filteredClients.length);

  const columnDefs: { key: ColumnKey; label: string }[] = [
    { key: "username", label: t("username") },
    { key: "name", label: t("name") },
    { key: "email", label: t("email") },
    { key: "contact", label: t("contact") },
    { key: "skype", label: t("skype") },
    { key: "active", label: t("active") },
    { key: "action", label: t("actions") },
  ];

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <motion.div
          initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <UserCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t("manageClients")}</h1>
              <p className="text-xs text-muted-foreground">
                {filteredClients.length} {t("clients")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => { addForm.reset(); setIsAddDialogOpen(true); }}
              data-testid="button-add-client"
            >
              <Plus className="h-4 w-4 mr-1" />
              {t("addClient")}
            </Button>
            {selectedClients.length > 0 && (
              <Button
                variant="destructive"
                onClick={() => setBulkDeleteConfirmOpen(true)}
                data-testid="button-bulk-delete-clients"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                ({selectedClients.length})
              </Button>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardContent className="pt-4 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("search")}
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    className="pl-9"
                    data-testid="input-search-clients"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" variant="outline" onClick={copyToClipboard} data-testid="button-copy-clients">
                    <Copy className="h-4 w-4 mr-1" /> {t("copyToClipboard")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={exportToCsv} data-testid="button-csv-clients">
                    <FileSpreadsheet className="h-4 w-4 mr-1" /> {t("exportCsv")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={exportToCsv} data-testid="button-excel-clients">
                    <FileSpreadsheet className="h-4 w-4 mr-1" /> {t("exportExcel")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => {}} data-testid="button-pdf-clients">
                    <FileText className="h-4 w-4 mr-1" /> {t("exportPdf")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => window.print()} data-testid="button-print-clients">
                    <Printer className="h-4 w-4 mr-1" /> {t("printTable")}
                  </Button>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground whitespace-nowrap">{t("showRecords")}:</span>
                    <Select value={String(recordsPerPage)} onValueChange={(v) => { setRecordsPerPage(Number(v)); setCurrentPage(1); }}>
                      <SelectTrigger className="w-20" data-testid="select-records-per-page">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[25, 50, 100, 200].map((n) => (
                          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="outline" data-testid="button-show-hide-columns">
                        <Columns3 className="h-4 w-4 mr-1" /> {t("showHideColumns")}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {columnDefs.map((col) => (
                        <DropdownMenuCheckboxItem
                          key={col.key}
                          checked={visibleColumns[col.key]}
                          onCheckedChange={(checked) =>
                            setVisibleColumns((prev) => ({ ...prev, [col.key]: !!checked }))
                          }
                        >
                          {col.label}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="rounded-lg border overflow-hidden">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead className="w-10">
                              <Checkbox
                                checked={paginatedClients.length > 0 && selectedClients.length === paginatedClients.length}
                                onCheckedChange={(checked) => handleSelectAll(!!checked)}
                                data-testid="checkbox-select-all-clients"
                              />
                            </TableHead>
                            {visibleColumns.username && <TableHead>{t("username")}</TableHead>}
                            {visibleColumns.name && <TableHead>{t("name")}</TableHead>}
                            {visibleColumns.email && <TableHead>{t("email")}</TableHead>}
                            {visibleColumns.contact && <TableHead>{t("contact")}</TableHead>}
                            {visibleColumns.skype && <TableHead>{t("skype")}</TableHead>}
                            {visibleColumns.active && <TableHead>{t("active")}</TableHead>}
                            {visibleColumns.action && <TableHead>{t("actions")}</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedClients.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                                {t("noData")}
                              </TableCell>
                            </TableRow>
                          ) : (
                            paginatedClients.map((client) => (
                              <TableRow
                                key={client.id}
                                data-testid={`row-client-${client.id}`}
                              >
                                <TableCell>
                                  <Checkbox
                                    checked={selectedClients.includes(client.id)}
                                    onCheckedChange={(checked) => handleSelectClient(client.id, !!checked)}
                                    data-testid={`checkbox-client-${client.id}`}
                                  />
                                </TableCell>
                                {visibleColumns.username && (
                                  <TableCell className="font-medium whitespace-nowrap">{client.username}</TableCell>
                                )}
                                {visibleColumns.name && (
                                  <TableCell className="whitespace-nowrap">{client.name || "-"}</TableCell>
                                )}
                                {visibleColumns.email && (
                                  <TableCell className="whitespace-nowrap">{client.email}</TableCell>
                                )}
                                {visibleColumns.contact && (
                                  <TableCell className="whitespace-nowrap">{client.contact || "-"}</TableCell>
                                )}
                                {visibleColumns.skype && (
                                  <TableCell className="whitespace-nowrap">{client.skype || "-"}</TableCell>
                                )}
                                {visibleColumns.active && (
                                  <TableCell>
                                    <Badge
                                      variant={client.status === "active" ? "default" : "secondary"}
                                    >
                                      {client.status === "active" ? t("active") : t("disabled")}
                                    </Badge>
                                  </TableCell>
                                )}
                                {visibleColumns.action && (
                                  <TableCell>
                                    <div className="flex items-center gap-1">
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => handleOpenView(client)}
                                        className="text-blue-500"
                                        data-testid={`button-view-client-${client.id}`}
                                      >
                                        <Eye className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => handleOpenEdit(client)}
                                        className="text-orange-500"
                                        data-testid={`button-edit-client-${client.id}`}
                                      >
                                        <Pencil className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => handleDeleteConfirm(client.id)}
                                        className="text-red-500"
                                        data-testid={`button-delete-client-${client.id}`}
                                      >
                                        <Trash2 className="h-4 w-4" />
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
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <p className="text-sm text-muted-foreground">
                      {t("showingEntries")} {filteredClients.length > 0 ? startIndex + 1 : 0} - {endIndex} / {filteredClients.length} {t("entries")}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(1)}
                        data-testid="button-page-first"
                      >
                        {t("first")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => p - 1)}
                        data-testid="button-page-previous"
                      >
                        {t("previous")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                        data-testid="button-page-next"
                      >
                        {t("next")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage(totalPages)}
                        data-testid="button-page-last"
                      >
                        {t("last")}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("addClient")}</DialogTitle>
          </DialogHeader>
          <Form {...addForm}>
            <form onSubmit={addForm.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={addForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("username")} *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("username")} data-testid="input-add-client-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("name")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("name")} data-testid="input-add-client-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={addForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("password")} *</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} placeholder={t("password")} data-testid="input-add-client-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addForm.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("companyName")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("companyName")} data-testid="input-add-client-company" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={addForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("email")}</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} placeholder={t("email")} data-testid="input-add-client-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("address")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("address")} data-testid="input-add-client-address" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={addForm.control}
                  name="skype"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("skype")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("skype")} data-testid="input-add-client-skype" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addForm.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("country")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("country")} data-testid="input-add-client-country" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={addForm.control}
                name="contact"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("contact")}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder={t("contact")} data-testid="input-add-client-contact" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)} data-testid="button-cancel-add-client">
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-add-client">
                  {createMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                  {t("submit")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("editClient")}</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit((data) => updateMutation.mutate({ ...data, id: selectedClient?.id || "" }))} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("username")} *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("username")} data-testid="input-edit-client-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("name")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("name")} data-testid="input-edit-client-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("password")}</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} placeholder={t("enterOnlyToUpdate")} data-testid="input-edit-client-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("companyName")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("companyName")} data-testid="input-edit-client-company" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("email")}</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} placeholder={t("email")} data-testid="input-edit-client-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("address")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("address")} data-testid="input-edit-client-address" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="skype"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("skype")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("skype")} data-testid="input-edit-client-skype" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("country")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("country")} data-testid="input-edit-client-country" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="contact"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("contact")}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t("contact")} data-testid="input-edit-client-contact" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("active")}</FormLabel>
                      <div className="flex items-center gap-2 h-9">
                        <Checkbox
                          checked={field.value === "active"}
                          onCheckedChange={(checked) => field.onChange(checked ? "active" : "disabled")}
                          data-testid="checkbox-edit-client-active"
                        />
                        <span className="text-sm">{t("yes")}</span>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)} data-testid="button-cancel-edit-client">
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={updateMutation.isPending} data-testid="button-submit-edit-client">
                  {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                  {t("update")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("viewClientDetails")}</DialogTitle>
          </DialogHeader>
          {selectedClient && (
            <div className="grid grid-cols-2 gap-x-8 gap-y-4">
              <div>
                <p className="text-sm font-semibold text-primary">{t("username")}</p>
                <p className="mt-1">{selectedClient.username}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("name")}</p>
                <p className="mt-1">{selectedClient.name || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("email")}</p>
                <p className="mt-1">{selectedClient.email}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("companyName")}</p>
                <p className="mt-1">{selectedClient.company || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("contact")}</p>
                <p className="mt-1">{selectedClient.contact || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("address")}</p>
                <p className="mt-1">{selectedClient.address || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("skype")}</p>
                <p className="mt-1">{selectedClient.skype || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("country")}</p>
                <p className="mt-1">{selectedClient.country || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("balance")}</p>
                <p className="mt-1">${selectedClient.balance || "0.00"}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{t("status")}</p>
                <div className="mt-1">
                  <Badge variant={selectedClient.status === "active" ? "default" : "secondary"}>
                    {selectedClient.status === "active" ? t("active") : t("disabled")}
                  </Badge>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteClient")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteClientConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-client">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (clientToDelete) deleteMutation.mutate(clientToDelete);
                setDeleteConfirmOpen(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-client"
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteConfirmOpen} onOpenChange={setBulkDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteClient")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteSelectedClientsConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                bulkDeleteMutation.mutate(selectedClients);
                setBulkDeleteConfirmOpen(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-bulk-delete-clients"
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}
