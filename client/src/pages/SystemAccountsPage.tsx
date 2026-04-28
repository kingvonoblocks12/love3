import { useState } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  UserCog,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Phone,
  Mail,
  User,
  BadgeCheck,
  Headphones,
  Timer,
} from "lucide-react";
import { motion } from "framer-motion";
import type { User as UserType } from "@shared/schema";

export default function SystemAccountsPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserType | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    firstName: "",
    secondName: "",
    email: "",
    phone: "",
    activeFrom: "",
    activeTo: "",
  });

  const { data: accounts = [], isLoading } = useQuery<UserType[]>({
    queryKey: ["/api/admin/system-accounts", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/system-accounts?adminId=${user?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!user?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiRequest("POST", "/api/admin/system-accounts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system-accounts", user?.id] });
      resetForm();
      toast({ title: t("success") || "Success", description: language === "ar" ? "تم إنشاء الحساب بنجاح" : "Account created successfully" });
    },
    onError: (error: any) => {
      toast({ title: t("error") || "Error", description: error?.message || "Failed to create account", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      return apiRequest("PUT", `/api/admin/system-accounts/${id}`, { ...data, adminId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system-accounts", user?.id] });
      resetForm();
      toast({ title: t("success") || "Success", description: language === "ar" ? "تم تحديث الحساب بنجاح" : "Account updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: t("error") || "Error", description: error?.message || "Failed to update account", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/system-accounts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system-accounts", user?.id] });
      toast({ title: t("success") || "Success", description: language === "ar" ? "تم حذف الحساب" : "Account deleted" });
    },
    onError: () => {
      toast({ title: t("error") || "Error", description: "Failed to delete account", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setShowDialog(false);
    setEditingAccount(null);
    setShowPassword(false);
    setFormData({ username: "", password: "", firstName: "", secondName: "", email: "", phone: "", activeFrom: "", activeTo: "" });
  };

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setFormData({ username: "", password: "", firstName: "", secondName: "", email: "", phone: "", activeFrom: "", activeTo: "" });
    setShowDialog(true);
  };

  const handleOpenEdit = (account: UserType) => {
    setEditingAccount(account);
    setFormData({
      username: account.username?.replace(" support", "") || "",
      password: "",
      firstName: account.firstName || "",
      secondName: account.secondName || "",
      email: account.email || "",
      phone: (account as any).phone || "",
      activeFrom: (account as any).activeFrom || "",
      activeTo: (account as any).activeTo || "",
    });
    setShowDialog(true);
  };

  const handleSubmit = () => {
    if (!formData.username.trim()) {
      toast({ title: t("error") || "Error", description: language === "ar" ? "اسم المستخدم مطلوب" : "Username is required", variant: "destructive" });
      return;
    }
    if (!editingAccount && !formData.password.trim()) {
      toast({ title: t("error") || "Error", description: language === "ar" ? "كلمة المرور مطلوبة" : "Password is required", variant: "destructive" });
      return;
    }
    if ((formData.activeFrom && !formData.activeTo) || (!formData.activeFrom && formData.activeTo)) {
      toast({ title: t("error") || "Error", description: language === "ar" ? "يجب تحديد وقت البداية والنهاية معاً" : "Both start and end time are required", variant: "destructive" });
      return;
    }

    if (editingAccount) {
      updateMutation.mutate({ id: editingAccount.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm(language === "ar" ? "هل أنت متأكد من حذف هذا الحساب؟" : "Are you sure you want to delete this account?")) {
      deleteMutation.mutate(id);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const isAccountActive = (account: UserType) => {
    return account.isActive;
  };

  const formatTime12 = (time24: string) => {
    if (!time24) return "";
    const [h, m] = time24.split(":").map(Number);
    const period = h >= 12 ? (language === "ar" ? "م" : "PM") : (language === "ar" ? "ص" : "AM");
    const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${hour12}:${m.toString().padStart(2, "0")} ${period}`;
  };

  const activeCount = accounts.filter(a => isAccountActive(a)).length;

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
              <ShieldCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-page-title">
                {language === "ar" ? "حسابات النظام" : "System Accounts"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {language === "ar" ? "إدارة حسابات الدعم الفني" : "Manage support staff accounts"}
              </p>
            </div>
          </div>
          <Button onClick={handleOpenCreate} data-testid="button-create-system-account">
            <Plus className="h-4 w-4 mr-2" />
            {language === "ar" ? "إضافة حساب" : "Add Account"}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card data-testid="card-stat-total">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-md bg-blue-500/10">
                <UserCog className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  {language === "ar" ? "إجمالي الحسابات" : "Total Accounts"}
                </p>
                <p className="text-2xl font-bold">{accounts.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card data-testid="card-stat-active">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-md bg-emerald-500/10">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  {language === "ar" ? "الحسابات النشطة" : "Active Accounts"}
                </p>
                <p className="text-2xl font-bold text-emerald-500">{activeCount}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : accounts.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <UserCog className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground" data-testid="text-no-accounts">
                {language === "ar" ? "لا توجد حسابات نظام بعد" : "No system accounts yet"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {language === "ar" ? "أضف حساب دعم فني جديد للبدء" : "Add a new support account to get started"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {accounts.map((account) => {
              const active = isAccountActive(account);
              const hasWorkingHours = !!(account as any).activeFrom && !!(account as any).activeTo;
              return (
                <motion.div
                  key={account.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card
                    className="relative overflow-visible"
                    data-testid={`card-system-account-${account.id}`}
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${active ? "bg-gradient-to-br from-blue-500 to-blue-600" : "bg-muted-foreground"}`}>
                            {account.firstName?.[0]?.toUpperCase() || "S"}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-sm truncate" data-testid={`text-username-${account.id}`}>
                                {account.username}
                              </span>
                              <BadgeCheck className="h-4 w-4 text-blue-500 shrink-0" />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {account.firstName} {account.secondName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleOpenEdit(account)}
                            data-testid={`button-edit-${account.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(account.id)}
                            disabled={deleteMutation.isPending}
                            data-testid={`button-delete-${account.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={active ? "default" : "secondary"} className="text-xs">
                          <Headphones className="h-3 w-3 mr-1" />
                          Support
                        </Badge>
                        {active ? (
                          <Badge className="bg-emerald-600 text-xs">
                            {language === "ar" ? "نشط" : "Active"}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            {language === "ar" ? "غير نشط" : "Inactive"}
                          </Badge>
                        )}
                        {hasWorkingHours && (
                          <Badge variant="outline" className="text-xs">
                            <Timer className="h-3 w-3 mr-1" />
                            {language === "ar" ? "ساعات محددة" : "Scheduled"}
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs text-muted-foreground">
                        {account.email && account.email !== `${account.username}@system.local` && (
                          <div className="flex items-center gap-2">
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{account.email}</span>
                          </div>
                        )}
                        {(account as any).phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 shrink-0" />
                            <span>{(account as any).phone}</span>
                          </div>
                        )}
                        {hasWorkingHours && (
                          <div className="flex items-center gap-2">
                            <Timer className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {language === "ar" ? "ساعات العمل: " : "Working Hours: "}
                              {formatTime12((account as any).activeFrom)} - {formatTime12((account as any).activeTo)}
                            </span>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        <Dialog open={showDialog} onOpenChange={(open) => { if (!open) resetForm(); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                {editingAccount
                  ? (language === "ar" ? "تعديل حساب النظام" : "Edit System Account")
                  : (language === "ar" ? "إنشاء حساب نظام" : "Create System Account")
                }
              </DialogTitle>
              <DialogDescription>
                {language === "ar" ? "حساب دعم فني بصلاحيات محدودة" : "Support account with limited permissions"}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto">
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {language === "ar" ? "اسم المستخدم" : "Username"} *
                </label>
                <Input
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder={language === "ar" ? "أدخل اسم المستخدم" : "Enter username"}
                  disabled={!!editingAccount}
                  data-testid="input-username"
                />
                {!editingAccount && (
                  <p className="text-xs text-muted-foreground">
                    {language === "ar" ? 'سيتم إضافة "support" تلقائياً بعد الاسم' : '"support" will be appended automatically'}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1">
                  {language === "ar" ? "كلمة المرور" : "Password"}
                  {!editingAccount && " *"}
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingAccount ? (language === "ar" ? "اتركها فارغة للإبقاء على الحالية" : "Leave empty to keep current") : (language === "ar" ? "أدخل كلمة المرور" : "Enter password")}
                    data-testid="input-password"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="absolute ltr:right-0 rtl:left-0 top-0"
                    onClick={() => setShowPassword(!showPassword)}
                    data-testid="button-toggle-password"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {language === "ar" ? "الاسم الأول" : "First Name"}
                  </label>
                  <Input
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder={language === "ar" ? "الاسم الأول" : "First name"}
                    data-testid="input-first-name"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {language === "ar" ? "الاسم الثاني" : "Second Name"}
                  </label>
                  <Input
                    value={formData.secondName}
                    onChange={(e) => setFormData({ ...formData, secondName: e.target.value })}
                    placeholder={language === "ar" ? "الاسم الثاني" : "Second name"}
                    data-testid="input-second-name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {language === "ar" ? "البريد الإلكتروني" : "Email"}
                </label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@example.com"
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  {language === "ar" ? "رقم الهاتف" : "Phone Number"}
                </label>
                <Input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder={language === "ar" ? "أدخل رقم الهاتف" : "Enter phone number"}
                  data-testid="input-phone"
                />
              </div>

              <div className="space-y-3 rounded-md border p-3">
                <label className="text-sm font-medium flex items-center gap-1">
                  <Timer className="h-3.5 w-3.5" />
                  {language === "ar" ? "ساعات العمل المسموحة" : "Allowed Working Hours"}
                </label>
                <p className="text-xs text-muted-foreground">
                  {language === "ar" 
                    ? "حدد الوقت الذي يُسمح فيه لهذا الحساب بتسجيل الدخول. اتركه فارغاً للسماح بالدخول في أي وقت." 
                    : "Set the time window when this account can login. Leave empty for 24/7 access."}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      {language === "ar" ? "من الساعة" : "From"}
                    </label>
                    <Input
                      type="time"
                      value={formData.activeFrom}
                      onChange={(e) => setFormData({ ...formData, activeFrom: e.target.value })}
                      data-testid="input-active-from"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      {language === "ar" ? "إلى الساعة" : "To"}
                    </label>
                    <Input
                      type="time"
                      value={formData.activeTo}
                      onChange={(e) => setFormData({ ...formData, activeTo: e.target.value })}
                      data-testid="input-active-to"
                    />
                  </div>
                </div>
                {formData.activeFrom && formData.activeTo && (
                  <div className="text-xs text-muted-foreground bg-muted p-2 rounded-md">
                    {language === "ar" 
                      ? `الحساب سيعمل من ${formatTime12(formData.activeFrom)} إلى ${formatTime12(formData.activeTo)}` 
                      : `Account active from ${formatTime12(formData.activeFrom)} to ${formatTime12(formData.activeTo)}`}
                  </div>
                )}
              </div>

              <div className="rounded-md bg-muted p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Headphones className="h-4 w-4 shrink-0" />
                  <span>
                    {language === "ar"
                      ? "هذا الحساب سيكون له صلاحية الوصول فقط إلى محادثات الدعم وطلبات الوكلاء"
                      : "This account will only have access to Support Conversations and Agent Requests"}
                  </span>
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={resetForm} data-testid="button-cancel">
                {language === "ar" ? "إلغاء" : "Cancel"}
              </Button>
              <Button onClick={handleSubmit} disabled={isPending} data-testid="button-submit">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {editingAccount
                  ? (language === "ar" ? "حفظ التعديلات" : "Save Changes")
                  : (language === "ar" ? "إنشاء الحساب" : "Create Account")
                }
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>
    </MainLayout>
  );
}
