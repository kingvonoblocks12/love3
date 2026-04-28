import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Database,
  Users,
  MessageSquare,
  Phone,
  CreditCard,
  FileText,
  Globe,
  History,
  BarChart3,
  Search,
  Trash2,
  Edit,
  Eye,
  Download,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Shield,
  Clock,
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

const TABS = [
  { id: "overview", label: "Overview", labelAr: "نظرة عامة", icon: BarChart3 },
  { id: "archived-accounts", label: "Archived Accounts", labelAr: "الحسابات المحفوظة", icon: Shield },
  { id: "users", label: "Users", labelAr: "المستخدمين", icon: Users },
  { id: "messages", label: "Messages", labelAr: "الرسائل", icon: MessageSquare },
  { id: "phone-numbers", label: "Phone Numbers", labelAr: "الأرقام", icon: Phone },
  { id: "credit-requests", label: "Payments", labelAr: "المدفوعات", icon: CreditCard },
  { id: "number-requests", label: "Requests", labelAr: "الطلبات", icon: FileText },
  { id: "countries", label: "Countries", labelAr: "الدول", icon: Globe },
  { id: "sms-ranges", label: "SMS Ranges", labelAr: "نطاقات SMS", icon: Database },
  { id: "login-history", label: "Login History", labelAr: "سجل الدخول", icon: History },
  { id: "assignment-history", label: "Assignments", labelAr: "التعيينات", icon: Clock },
  { id: "failed-logins", label: "Failed Logins", labelAr: "محاولات فاشلة", icon: AlertTriangle },
];

function DataCenterLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Login failed");
        return;
      }
      if (data.user?.role !== "admin") {
        setError("Admin access only - الوصول للمسؤول فقط");
        return;
      }
      onLogin();
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <Database className="w-10 h-10 text-blue-400" />
            <h1 className="text-3xl font-bold text-white">Data Center</h1>
          </div>
          <p className="text-slate-400">مركز البيانات - Admin Access Only</p>
        </div>
        <Card className="border-slate-700 bg-slate-800/50 backdrop-blur">
          <CardContent className="pt-6">
            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label className="text-slate-300">Username</Label>
                <Input
                  data-testid="input-dc-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="bg-slate-700/50 border-slate-600 text-white"
                  placeholder="Admin username"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Password</Label>
                <Input
                  data-testid="input-dc-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-slate-700/50 border-slate-600 text-white"
                  placeholder="Password"
                  required
                />
              </div>
              <Button
                data-testid="button-dc-login"
                type="submit"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Logging in..." : "Login to Data Center"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 justify-center mt-4" data-testid="pagination-controls">
      <Button
        size="sm"
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        data-testid="button-prev-page"
      >
        <ChevronLeft className="w-4 h-4" />
      </Button>
      <span className="text-sm text-muted-foreground">
        {page} / {totalPages || 1}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        data-testid="button-next-page"
      >
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

function OverviewSection() {
  const { data: stats } = useQuery<any>({
    queryKey: ["/api/data-center/stats"],
  });

  const statCards = [
    { label: "Users", labelAr: "مستخدمين", value: stats?.totalUsers || 0, icon: Users, color: "text-blue-400" },
    { label: "Messages", labelAr: "رسائل", value: stats?.totalMessages || 0, icon: MessageSquare, color: "text-green-400" },
    { label: "Phone Numbers", labelAr: "أرقام", value: stats?.totalPhoneNumbers || 0, icon: Phone, color: "text-purple-400" },
    { label: "Credit Requests", labelAr: "طلبات رصيد", value: stats?.totalCreditRequests || 0, icon: CreditCard, color: "text-yellow-400" },
    { label: "Countries", labelAr: "دول", value: stats?.totalCountries || 0, icon: Globe, color: "text-amber-400" },
    { label: "SMS Ranges", labelAr: "نطاقات", value: stats?.totalSmsRanges || 0, icon: Database, color: "text-pink-400" },
    { label: "Active Users", labelAr: "نشطين", value: stats?.activeUsers || 0, icon: Shield, color: "text-emerald-400" },
    { label: "Agents", labelAr: "وكلاء", value: stats?.totalAgents || 0, icon: Users, color: "text-orange-400" },
    { label: "Clients", labelAr: "عملاء", value: stats?.totalClients || 0, icon: Users, color: "text-indigo-400" },
    { label: "Archived", labelAr: "محفوظة", value: stats?.totalArchivedAccounts || 0, icon: Shield, color: "text-cyan-400" },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold" data-testid="text-overview-title">Overview - نظرة عامة</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((s) => (
          <Card key={s.label} data-testid={`card-stat-${s.label.toLowerCase().replace(/\s/g, "-")}`}>
            <CardContent className="flex items-center gap-4 p-4">
              <s.icon className={`w-8 h-8 ${s.color}`} />
              <div>
                <p className="text-2xl font-bold" data-testid={`text-stat-value-${s.label.toLowerCase().replace(/\s/g, "-")}`}>{s.value}</p>
                <p className="text-sm text-muted-foreground">{s.label} - {s.labelAr}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ArchivedAccountsSection() {
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <div className="mb-4">
        <h2 className="text-xl font-semibold" data-testid="text-archived-title">Archived Accounts - الحسابات المحفوظة</h2>
        <p className="text-sm text-muted-foreground mt-1">
          All accounts created on the platform are permanently saved here and cannot be deleted.
          <br />
          جميع الحسابات التي تم إنشاؤها على المنصة محفوظة هنا بشكل دائم ولا يمكن حذفها.
        </p>
      </div>
      <DataTable
        endpoint="archived-accounts"
        searchPlaceholder="Search archived accounts... بحث في الحسابات المحفوظة"
        columns={[
          { key: "username", label: "Username" },
          { key: "firstName", label: "First Name" },
          { key: "secondName", label: "Last Name" },
          { key: "email", label: "Email" },
          { key: "role", label: "Role" },
          { key: "isActive", label: "Active" },
          { key: "originalCreatedAt", label: "Created" },
          { key: "archivedAt", label: "Archived" },
        ]}
        filters={[
          {
            key: "role",
            label: "Role",
            options: [
              { value: "admin", label: "Admin" },
              { value: "agent", label: "Agent" },
              { value: "user", label: "User" },
              { value: "client", label: "Client" },
              { value: "tester", label: "Tester" },
              { value: "sub_admin", label: "Sub Admin" },
            ],
          },
        ]}
        onView={(item) => setViewItem(item)}
        renderCell={(key, value, item) => {
          if (key === "isActive") return <Badge variant={value ? "default" : "secondary"}>{value ? "Active" : "Inactive"}</Badge>;
          if (key === "role") return <Badge variant="outline">{value}</Badge>;
          if (key === "originalCreatedAt" || key === "archivedAt") {
            return value ? new Date(value).toLocaleString() : "-";
          }
          return undefined;
        }}
      />
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function DataTable({
  endpoint,
  columns,
  searchPlaceholder,
  filters,
  onEdit,
  onDelete,
  onView,
  renderCell,
}: {
  endpoint: string;
  columns: { key: string; label: string }[];
  searchPlaceholder?: string;
  filters?: { key: string; label: string; options: { value: string; label: string }[] }[];
  onEdit?: (item: any) => void;
  onDelete?: (item: any) => void;
  onView?: (item: any) => void;
  renderCell?: (key: string, value: any, item: any) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const queryParams = new URLSearchParams();
  queryParams.set("page", page.toString());
  queryParams.set("limit", "30");
  if (search) queryParams.set("search", search);
  Object.entries(filterValues).forEach(([k, v]) => {
    if (v && v !== "all") queryParams.set(k, v);
  });

  const queryKey = [`/api/data-center/${endpoint}`, page, search, JSON.stringify(filterValues)];

  const { data, isLoading } = useQuery<PaginatedResponse<any>>({
    queryKey,
    queryFn: async () => {
      const res = await fetch(`/api/data-center/${endpoint}?${queryParams.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/data-center/${endpoint}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/data-center/${endpoint}`] });
      toast({ title: "Deleted successfully - تم الحذف" });
    },
    onError: () => {
      toast({ title: "Delete failed - فشل الحذف", variant: "destructive" });
    },
  });

  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const handleExportCSV = () => {
    if (!data?.data?.length) return;
    const headers = columns.map((c) => c.label).join(",");
    const rows = data.data.map((item: any) =>
      columns.map((c) => {
        const val = item[c.key];
        if (val === null || val === undefined) return "";
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(",")
    );
    const csv = [headers, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${endpoint}-export.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const items = data?.data || (Array.isArray(data) ? data : []);
  const totalPages = data?.totalPages || 1;
  const total = data?.total || items.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            data-testid={`input-search-${endpoint}`}
            placeholder={searchPlaceholder || "Search..."}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        {filters?.map((f) => (
          <Select
            key={f.key}
            value={filterValues[f.key] || "all"}
            onValueChange={(v) => {
              setFilterValues((prev) => ({ ...prev, [f.key]: v }));
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]" data-testid={`select-filter-${f.key}`}>
              <SelectValue placeholder={f.label} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All - الكل</SelectItem>
              {f.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}
        <Button variant="outline" size="sm" onClick={handleExportCSV} data-testid={`button-export-${endpoint}`}>
          <Download className="w-4 h-4 mr-1" />
          CSV
        </Button>
        <Badge variant="secondary" data-testid={`badge-total-${endpoint}`}>{total} records</Badge>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="border rounded-md overflow-auto max-h-[60vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                {columns.map((col) => (
                  <TableHead key={col.key}>{col.label}</TableHead>
                ))}
                {(onEdit || onDelete || onView) && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length + 2} className="text-center py-8 text-muted-foreground">
                    No data - لا توجد بيانات
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item: any, idx: number) => (
                  <TableRow key={item.id || idx} data-testid={`row-${endpoint}-${item.id || idx}`}>
                    <TableCell className="text-muted-foreground text-xs">
                      {(page - 1) * 30 + idx + 1}
                    </TableCell>
                    {columns.map((col) => (
                      <TableCell key={col.key} className="max-w-[200px] truncate">
                        {renderCell ? renderCell(col.key, item[col.key], item) : (
                          item[col.key] === null || item[col.key] === undefined
                            ? <span className="text-muted-foreground">-</span>
                            : typeof item[col.key] === "boolean"
                              ? <Badge variant={item[col.key] ? "default" : "secondary"}>{item[col.key] ? "Yes" : "No"}</Badge>
                              : String(item[col.key])
                        )}
                      </TableCell>
                    ))}
                    {(onEdit || onDelete || onView) && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {onView && (
                            <Button size="icon" variant="ghost" onClick={() => onView(item)} data-testid={`button-view-${item.id}`}>
                              <Eye className="w-4 h-4" />
                            </Button>
                          )}
                          {onEdit && (
                            <Button size="icon" variant="ghost" onClick={() => onEdit(item)} data-testid={`button-edit-${item.id}`}>
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
                          {onDelete && (
                            <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(item)} data-testid={`button-delete-${item.id}`}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {data?.totalPages && data.totalPages > 1 && (
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Delete - تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this record? This action cannot be undone.
              <br />
              هل أنت متأكد من حذف هذا السجل؟ لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-delete"
              onClick={() => {
                if (deleteTarget) {
                  deleteMutation.mutate(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
            >
              Delete - حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditDialog({
  item,
  fields,
  endpoint,
  onClose,
}: {
  item: any;
  fields: { key: string; label: string; type?: string }[];
  endpoint: string;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState<Record<string, any>>({ ...item });
  const { toast } = useToast();

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("PUT", `/api/data-center/${endpoint}/${item.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/data-center/${endpoint}`] });
      toast({ title: "Updated successfully - تم التحديث" });
      onClose();
    },
    onError: () => {
      toast({ title: "Update failed - فشل التحديث", variant: "destructive" });
    },
  });

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Edit Record - تعديل السجل</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <Label className="text-sm">{f.label}</Label>
              <Input
                data-testid={`input-edit-${f.key}`}
                type={f.type || "text"}
                value={formData[f.key] ?? ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, [f.key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            data-testid="button-save-edit"
            onClick={() => updateMutation.mutate(formData)}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? "Saving..." : "Save - حفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ViewDialog({ item, onClose }: { item: any; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Record Details - تفاصيل السجل</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {Object.entries(item).map(([key, value]) => (
            <div key={key} className="flex gap-2 text-sm border-b pb-1">
              <span className="font-medium min-w-[120px] text-muted-foreground">{key}:</span>
              <span className="break-all">
                {value === null || value === undefined
                  ? "-"
                  : typeof value === "boolean"
                    ? value ? "Yes" : "No"
                    : typeof value === "object"
                      ? JSON.stringify(value)
                      : String(value)}
              </span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UsersSection() {
  const [editItem, setEditItem] = useState<any>(null);
  const [viewItem, setViewItem] = useState<any>(null);

  const editFields = [
    { key: "firstName", label: "First Name" },
    { key: "secondName", label: "Second Name" },
    { key: "email", label: "Email" },
    { key: "username", label: "Username" },
    { key: "role", label: "Role" },
    { key: "usdBalance", label: "USD Balance" },
    { key: "eurBalance", label: "EUR Balance" },
    { key: "contact", label: "Contact" },
    { key: "companyName", label: "Company" },
    { key: "country", label: "Country" },
  ];

  return (
    <>
      <DataTable
        endpoint="users"
        searchPlaceholder="Search users... بحث عن مستخدم"
        columns={[
          { key: "username", label: "Username" },
          { key: "firstName", label: "First Name" },
          { key: "secondName", label: "Last Name" },
          { key: "email", label: "Email" },
          { key: "role", label: "Role" },
          { key: "isActive", label: "Active" },
          { key: "usdBalance", label: "USD" },
          { key: "createdAt", label: "Created" },
        ]}
        filters={[
          {
            key: "role",
            label: "Role",
            options: [
              { value: "admin", label: "Admin" },
              { value: "agent", label: "Agent" },
              { value: "user", label: "User" },
              { value: "client", label: "Client" },
              { value: "tester", label: "Tester" },
              { value: "sub_admin", label: "Sub Admin" },
            ],
          },
        ]}
        onView={(item) => setViewItem(item)}
        onEdit={(item) => setEditItem(item)}
        onDelete={() => {}}
        renderCell={(key, value, item) => {
          if (key === "isActive") return <Badge variant={value ? "default" : "secondary"}>{value ? "Active" : "Inactive"}</Badge>;
          if (key === "role") return <Badge variant="outline">{value}</Badge>;
          if (key === "createdAt") return value ? new Date(value).toLocaleDateString() : "-";
          return undefined;
        }}
      />
      {editItem && <EditDialog item={editItem} fields={editFields} endpoint="users" onClose={() => setEditItem(null)} />}
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function MessagesSection() {
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="messages"
        searchPlaceholder="Search messages... بحث في الرسائل"
        columns={[
          { key: "time", label: "Time" },
          { key: "country", label: "Country" },
          { key: "number", label: "Number" },
          { key: "cllr", label: "CLI" },
          { key: "content", label: "Content" },
          { key: "payout", label: "Payout" },
          { key: "provider", label: "Provider" },
          { key: "cause", label: "Status" },
        ]}
        onView={(item) => setViewItem(item)}
        onDelete={() => {}}
        renderCell={(key, value) => {
          if (key === "time") return value ? new Date(value).toLocaleString() : "-";
          if (key === "content") return value ? (value.length > 50 ? value.substring(0, 50) + "..." : value) : "-";
          if (key === "cause") return <Badge variant={value === "Success" ? "default" : "secondary"}>{value || "-"}</Badge>;
          return undefined;
        }}
      />
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function PhoneNumbersSection() {
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="phone-numbers"
        searchPlaceholder="Search numbers... بحث عن رقم"
        columns={[
          { key: "number", label: "Number" },
          { key: "isActive", label: "Active" },
          { key: "payout", label: "Payout" },
          { key: "username", label: "User" },
          { key: "clientId", label: "Client" },
          { key: "createdAt", label: "Created" },
        ]}
        onView={(item) => setViewItem(item)}
        onDelete={() => {}}
        renderCell={(key, value) => {
          if (key === "isActive") return <Badge variant={value ? "default" : "secondary"}>{value ? "Active" : "Inactive"}</Badge>;
          if (key === "createdAt") return value ? new Date(value).toLocaleDateString() : "-";
          return undefined;
        }}
      />
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function CreditSection() {
  const [editItem, setEditItem] = useState<any>(null);
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="credit-requests"
        searchPlaceholder="Search payments... بحث في المدفوعات"
        columns={[
          { key: "userId", label: "User ID" },
          { key: "amount", label: "Amount" },
          { key: "currency", label: "Currency" },
          { key: "status", label: "Status" },
          { key: "paymentMethod", label: "Method" },
          { key: "createdAt", label: "Date" },
        ]}
        filters={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "pending", label: "Pending" },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
            ],
          },
        ]}
        onView={(item) => setViewItem(item)}
        onEdit={(item) => setEditItem(item)}
        renderCell={(key, value) => {
          if (key === "status") {
            const v = value as string;
            return <Badge variant={v === "approved" ? "default" : v === "rejected" ? "destructive" : "secondary"}>{v}</Badge>;
          }
          if (key === "createdAt") return value ? new Date(value).toLocaleString() : "-";
          return undefined;
        }}
      />
      {editItem && (
        <EditDialog
          item={editItem}
          fields={[
            { key: "status", label: "Status" },
            { key: "amount", label: "Amount" },
            { key: "notes", label: "Notes" },
          ]}
          endpoint="credit-requests"
          onClose={() => setEditItem(null)}
        />
      )}
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function NumberRequestsSection() {
  const [editItem, setEditItem] = useState<any>(null);
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="number-requests"
        searchPlaceholder="Search requests... بحث في الطلبات"
        columns={[
          { key: "userId", label: "User ID" },
          { key: "countryId", label: "Country" },
          { key: "quantity", label: "Qty" },
          { key: "status", label: "Status" },
          { key: "siteUrl", label: "Site URL" },
          { key: "createdAt", label: "Date" },
        ]}
        onView={(item) => setViewItem(item)}
        onEdit={(item) => setEditItem(item)}
        renderCell={(key, value) => {
          if (key === "status") {
            const v = value as string;
            return <Badge variant={v === "approved" ? "default" : v === "rejected" ? "destructive" : "secondary"}>{v}</Badge>;
          }
          if (key === "createdAt") return value ? new Date(value).toLocaleString() : "-";
          return undefined;
        }}
      />
      {editItem && (
        <EditDialog
          item={editItem}
          fields={[{ key: "status", label: "Status" }, { key: "quantity", label: "Quantity" }]}
          endpoint="number-requests"
          onClose={() => setEditItem(null)}
        />
      )}
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function CountriesSection() {
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="countries"
        searchPlaceholder="Search countries... بحث عن دولة"
        columns={[
          { key: "name", label: "Name" },
          { key: "code", label: "Code" },
          { key: "price", label: "Price" },
          { key: "availableNumbers", label: "Available Numbers" },
        ]}
        onView={(item) => setViewItem(item)}
      />
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function SmsRangesSection() {
  const [viewItem, setViewItem] = useState<any>(null);

  return (
    <>
      <DataTable
        endpoint="sms-ranges"
        searchPlaceholder="Search ranges... بحث في النطاقات"
        columns={[
          { key: "name", label: "Name" },
          { key: "provider", label: "Provider" },
          { key: "prefix", label: "Prefix" },
          { key: "active", label: "Active" },
          { key: "payout", label: "Payout" },
          { key: "currency", label: "Currency" },
        ]}
        onView={(item) => setViewItem(item)}
        renderCell={(key, value) => {
          if (key === "active") return <Badge variant={value ? "default" : "secondary"}>{value ? "Active" : "Inactive"}</Badge>;
          return undefined;
        }}
      />
      {viewItem && <ViewDialog item={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function LoginHistorySection() {
  return (
    <DataTable
      endpoint="login-history"
      searchPlaceholder="Search by username or IP... بحث"
      columns={[
        { key: "username", label: "Username" },
        { key: "ipAddress", label: "IP Address" },
        { key: "browser", label: "Browser" },
        { key: "os", label: "OS" },
        { key: "status", label: "Status" },
        { key: "createdAt", label: "Login Time" },
      ]}
      renderCell={(key, value) => {
        if (key === "createdAt") return value ? new Date(value).toLocaleString() : "-";
        if (key === "status") return <Badge variant={value === "success" ? "default" : "destructive"}>{value || "-"}</Badge>;
        if (key === "userAgent") return value ? (String(value).length > 40 ? String(value).substring(0, 40) + "..." : value) : "-";
        return undefined;
      }}
    />
  );
}

function AssignmentHistorySection() {
  return (
    <DataTable
      endpoint="assignment-history"
      searchPlaceholder="Search assignments... بحث"
      columns={[
        { key: "number", label: "Number" },
        { key: "userId", label: "User ID" },
        { key: "payout", label: "Payout" },
        { key: "isTest", label: "Test" },
        { key: "assignedAt", label: "Assigned" },
        { key: "removedAt", label: "Removed" },
      ]}
      renderCell={(key, value) => {
        if (key === "assignedAt" || key === "removedAt") return value ? new Date(value).toLocaleString() : "-";
        return undefined;
      }}
    />
  );
}

function FailedLoginsSection() {
  return (
    <DataTable
      endpoint="failed-logins"
      searchPlaceholder="Search failed logins... بحث"
      columns={[
        { key: "usernameAttempted", label: "Username" },
        { key: "ipAddress", label: "IP Address" },
        { key: "failureReason", label: "Reason" },
        { key: "attemptsCount", label: "Attempts" },
        { key: "isBlocked", label: "Blocked" },
        { key: "createdAt", label: "Time" },
      ]}
      renderCell={(key, value) => {
        if (key === "createdAt") return value ? new Date(value).toLocaleString() : "-";
        return undefined;
      }}
    />
  );
}

export default function DataCenter() {
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [, setLocation] = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.role === "admin") setAuthenticated(true);
      })
      .catch(() => {});
  }, []);

  if (!authenticated) {
    return <DataCenterLogin onLogin={() => setAuthenticated(true)} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case "overview": return <OverviewSection />;
      case "archived-accounts": return <ArchivedAccountsSection />;
      case "users": return <UsersSection />;
      case "messages": return <MessagesSection />;
      case "phone-numbers": return <PhoneNumbersSection />;
      case "credit-requests": return <CreditSection />;
      case "number-requests": return <NumberRequestsSection />;
      case "countries": return <CountriesSection />;
      case "sms-ranges": return <SmsRangesSection />;
      case "login-history": return <LoginHistorySection />;
      case "assignment-history": return <AssignmentHistorySection />;
      case "failed-logins": return <FailedLoginsSection />;
      default: return <OverviewSection />;
    }
  };

  return (
    <div className="flex h-screen bg-background">
      <aside
        className={`${sidebarCollapsed ? "w-16" : "w-64"} bg-card border-r flex flex-col transition-all duration-200`}
        data-testid="sidebar-data-center"
      >
        <div className="p-4 border-b flex items-center gap-2">
          <Database className="w-6 h-6 text-primary flex-shrink-0" />
          {!sidebarCollapsed && <span className="font-bold text-lg">Data Center</span>}
        </div>
        <nav className="flex-1 overflow-auto py-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                data-testid={`nav-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary border-r-2 border-primary"
                    : "text-muted-foreground hover-elevate"
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {!sidebarCollapsed && (
                  <span className="truncate">{tab.label}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t space-y-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            data-testid="button-toggle-sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!sidebarCollapsed && "Collapse"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => setLocation("/dashboard")}
            data-testid="button-back-platform"
          >
            <ArrowLeft className="w-4 h-4" />
            {!sidebarCollapsed && "Back to Platform"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-destructive"
            onClick={() => {
              fetch("/api/auth/logout", { method: "POST", credentials: "include" })
                .then(() => {
                  setAuthenticated(false);
                });
            }}
            data-testid="button-dc-logout"
          >
            <LogOut className="w-4 h-4" />
            {!sidebarCollapsed && "Logout"}
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-50 bg-background border-b px-6 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold" data-testid="text-active-tab">
              {TABS.find((t) => t.id === activeTab)?.label} - {TABS.find((t) => t.id === activeTab)?.labelAr}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              <Shield className="w-3 h-3" />
              Admin Only
            </Badge>
          </div>
        </header>
        <div className="p-6">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
