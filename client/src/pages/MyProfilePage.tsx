import { useState, useRef, type ChangeEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { User, Lock, Save, Edit, Camera, Upload, ImageIcon } from "lucide-react";

import { MainLayout } from "@/components/MainLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const WORLD_COUNTRIES = [
  "Afghanistan","Albania","Algeria","Andorra","Angola","Argentina","Armenia","Australia","Austria","Azerbaijan",
  "Bahrain","Bangladesh","Belarus","Belgium","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil",
  "Brunei","Bulgaria","Burkina Faso","Burundi","Cambodia","Cameroon","Canada","Chad","Chile","China",
  "Colombia","Congo","Costa Rica","Croatia","Cuba","Cyprus","Czech Republic","Denmark","Djibouti","Dominican Republic",
  "Ecuador","Egypt","El Salvador","Estonia","Ethiopia","Finland","France","Gabon","Georgia","Germany",
  "Ghana","Greece","Guatemala","Guinea","Haiti","Honduras","Hungary","India","Indonesia","Iran",
  "Iraq","Ireland","Israel","Italy","Ivory Coast","Jamaica","Japan","Jordan","Kazakhstan","Kenya",
  "Kuwait","Kyrgyzstan","Laos","Latvia","Lebanon","Libya","Lithuania","Luxembourg","Madagascar","Malaysia",
  "Mali","Malta","Mexico","Moldova","Mongolia","Montenegro","Morocco","Mozambique","Myanmar","Namibia",
  "Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","North Korea","Norway","Oman","Pakistan",
  "Palestine","Panama","Paraguay","Peru","Philippines","Poland","Portugal","Qatar","Romania","Russia",
  "Rwanda","Saudi Arabia","Senegal","Serbia","Sierra Leone","Singapore","Slovakia","Slovenia","Somalia","South Africa",
  "South Korea","Spain","Sri Lanka","Sudan","Sweden","Switzerland","Syria","Taiwan","Tajikistan","Tanzania",
  "Thailand","Togo","Tunisia","Turkey","Turkmenistan","Uganda","Ukraine","United Arab Emirates","United Kingdom","United States",
  "Uruguay","Uzbekistan","Venezuela","Vietnam","Yemen","Zambia","Zimbabwe"
];

interface Country {
  id: string;
  name: string;
  code: string;
}

const profileSchema = z.object({
  firstName: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  countryId: z.string().optional(),
  contact: z.string().optional(),
  skypeId: z.string().optional(),
  companyName: z.string().optional(),
  address: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type ProfileFormData = z.infer<typeof profileSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

export default function MyProfilePage() {
  const { t, isRTL } = useLanguage();
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const [avatarKey, setAvatarKey] = useState(0);

  const { data: countries = [] } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
  });

  const profileForm = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      email: user?.email || "",
      countryId: user?.country || "",
      contact: user?.contact || "",
      skypeId: user?.skypeId || "",
      companyName: user?.companyName || "",
      address: user?.address || "",
    },
  });

  const passwordForm = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const response = await apiRequest("PATCH", `/api/users/${user?.id}/profile`, data);
      return response.json();
    },
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      toast({
        title: t("success"),
        description: t("profileUpdated"),
      });
    },
    onError: () => {
      toast({
        title: t("error"),
        description: t("updateFailed"),
        variant: "destructive",
      });
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async (data: PasswordFormData) => {
      const response = await apiRequest("PATCH", `/api/users/${user?.id}/password`, {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      return response.json();
    },
    onSuccess: () => {
      passwordForm.reset();
      toast({
        title: t("success"),
        description: t("passwordUpdated"),
      });
    },
    onError: () => {
      toast({
        title: t("error"),
        description: t("passwordUpdateFailed"),
        variant: "destructive",
      });
    },
  });

  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_FILE_SIZE = 2 * 1024 * 1024;

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return t("invalidFileType") || "Only JPG, PNG, and WEBP files are allowed";
    }
    if (file.size > MAX_FILE_SIZE) {
      return t("fileTooLarge") || "File size must be less than 2MB";
    }
    return null;
  };

  const uploadPictureMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("profilePicture", file);
      const response = await fetch(`/api/users/${user?.id}/profile-picture`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const err = await response.text();
        throw new Error(err || "Upload failed");
      }
      return response.json();
    },
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      setAvatarKey(prev => prev + 1);
      toast({ title: t("success"), description: t("profilePictureUpdated") || "Profile picture updated" });
    },
    onError: () => {
      toast({ title: t("error"), description: t("uploadFailed") || "Failed to upload picture", variant: "destructive" });
    },
  });

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateFile(file);
    if (error) {
      toast({ title: t("error"), description: error, variant: "destructive" });
      return;
    }
    uploadPictureMutation.mutate(file);
    e.target.value = "";
  };

  const handleUploadFromDevice = () => {
    setShowUploadMenu(false);
    fileInputRef.current?.click();
  };

  const handleCaptureFromCamera = () => {
    setShowUploadMenu(false);
    cameraInputRef.current?.click();
  };

  const onProfileSubmit = (data: ProfileFormData) => {
    updateProfileMutation.mutate(data);
  };

  const onPasswordSubmit = (data: PasswordFormData) => {
    updatePasswordMutation.mutate(data);
  };

  const formatLastLogin = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  };

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <User className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold" data-testid="text-page-title">{t("profile") || "Profile"}</h1>
            <p className="text-xs text-muted-foreground">Manage your personal information</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-5">
          <div className="lg:col-span-1 space-y-4">
            <Card className="border-border/40 shadow-sm">
              <CardContent className="pt-6">
                <div className="text-center mb-6">
                  <div className="relative inline-block">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={avatarKey}
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        {user?.profilePicture ? (
                          <img
                            src={user.profilePicture}
                            alt="Profile"
                            className="w-24 h-24 mx-auto rounded-full object-cover shadow-lg"
                            data-testid="avatar-profile"
                          />
                        ) : (
                          <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-amber-300 to-yellow-500 flex items-center justify-center text-4xl font-bold text-white shadow-lg" data-testid="avatar-profile">
                            {user?.firstName?.charAt(0)?.toUpperCase() || "U"}
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                    {uploadPictureMutation.isPending && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                        <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                    <button
                      onClick={() => setShowUploadMenu(!showUploadMenu)}
                      className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-primary flex items-center justify-center cursor-pointer hover-elevate"
                      data-testid="button-upload-avatar"
                      type="button"
                    >
                      <Camera className="h-3.5 w-3.5 text-primary-foreground" />
                    </button>
                    <AnimatePresence>
                      {showUploadMenu && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setShowUploadMenu(false)} />
                          <motion.div
                            initial={{ opacity: 0, y: -8, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.95 }}
                            transition={{ duration: 0.15 }}
                            className="absolute top-full mt-2 left-1/2 -translate-x-1/2 z-50 bg-popover border border-border rounded-md shadow-lg overflow-hidden min-w-[180px]"
                          >
                            <button
                              type="button"
                              onClick={handleUploadFromDevice}
                              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-left hover-elevate"
                              data-testid="button-upload-from-device"
                            >
                              <Upload className="h-4 w-4 text-muted-foreground" />
                              <span>{t("uploadFromDevice") || "Upload from device"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleCaptureFromCamera}
                              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-left hover-elevate border-t border-border"
                              data-testid="button-capture-camera"
                            >
                              <Camera className="h-4 w-4 text-muted-foreground" />
                              <span>{t("takePhoto") || "Take a photo"}</span>
                            </button>
                            <div className="px-3 py-1.5 border-t border-border">
                              <p className="text-[10px] text-muted-foreground">{t("maxFileSize") || "Max: 2MB"} (JPG, PNG, WEBP)</p>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleFileSelect}
                      className="hidden"
                      data-testid="input-avatar-file"
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handleFileSelect}
                      className="hidden"
                      data-testid="input-avatar-camera"
                    />
                  </div>
                </div>

                <div className="text-center space-y-1 mb-4">
                  <h3 className="font-bold text-lg" data-testid="text-profile-username">{user?.username || "User"}</h3>
                  <p className="text-sm text-primary" data-testid="text-profile-role">
                    {isAdmin ? "Admin" : user?.role === "client" ? "Client" : "Agent"}
                  </p>
                </div>


                <div className="space-y-3 text-sm">
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">NAME :</p>
                    <p data-testid="text-profile-name">{user?.firstName || "-"} {user?.secondName || ""}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">EMAIL:</p>
                    <p data-testid="text-profile-email">{user?.email || "-"}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">SKYPE:</p>
                    <p data-testid="text-profile-skype">{user?.skypeId || "-"}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">COUNTRY:</p>
                    <p data-testid="text-profile-country">{user?.country || "-"}</p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-border">
                  <p className="text-xs text-muted-foreground">Last Login</p>
                  <p className="text-sm text-primary font-medium" data-testid="text-last-login">
                    {formatLastLogin(user?.lastLogin)}
                  </p>
                </div>
              </CardContent>
            </Card>

          </div>

          <div className="lg:col-span-2">
            <Card>
              <CardContent className="pt-6">
                <Tabs defaultValue="edit-profile">
                  <TabsList className="mb-6">
                    <TabsTrigger value="edit-profile" data-testid="tab-edit-profile" className="gap-2">
                      <Edit className="h-4 w-4" />
                      {t("editProfile") || "Edit Profile"}
                    </TabsTrigger>
                    <TabsTrigger value="update-password" data-testid="tab-update-password" className="gap-2">
                      <Lock className="h-4 w-4" />
                      {t("updateYourPassword") || "Update Password"}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="edit-profile">
                    <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="username" className="font-semibold">{t("username") || "Username"}</Label>
                        <Input
                          id="username"
                          data-testid="input-profile-username"
                          value={user?.username || ""}
                          disabled
                          className="bg-muted cursor-not-allowed"
                        />
                        <p className="text-[10px] text-muted-foreground italic">
                          {isRTL ? "لا يمكن تغيير اسم المستخدم" : "Username cannot be changed"}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="firstName" className="font-semibold">{t("yourName")}</Label>
                        <Input
                          id="firstName"
                          data-testid="input-profile-name"
                          {...profileForm.register("firstName")}
                          placeholder={t("enterYourName")}
                        />
                        {profileForm.formState.errors.firstName && (
                          <p className="text-sm text-destructive">
                            {profileForm.formState.errors.firstName.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email" className="font-semibold">{t("yourEmail")}</Label>
                        <Input
                          id="email"
                          type="email"
                          data-testid="input-profile-email"
                          {...profileForm.register("email")}
                          placeholder={t("enterYourEmail")}
                        />
                        {profileForm.formState.errors.email && (
                          <p className="text-sm text-destructive">
                            {profileForm.formState.errors.email.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="contact" className="font-semibold">{t("contactNumber") || "Contact No."}</Label>
                        <Input
                          id="contact"
                          data-testid="input-profile-contact"
                          {...profileForm.register("contact")}
                          placeholder={t("contactNumber") || "Contact Number"}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="skypeId" className="font-semibold">{t("skypeId") || "Skype ID"}</Label>
                        <Input
                          id="skypeId"
                          data-testid="input-profile-skype"
                          {...profileForm.register("skypeId")}
                          placeholder={t("skypeId") || "Skype ID"}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="companyName" className="font-semibold">{t("companyName") || "Company Name"}</Label>
                        <Input
                          id="companyName"
                          data-testid="input-profile-company"
                          {...profileForm.register("companyName")}
                          placeholder={t("companyName") || "Company Name"}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="address" className="font-semibold">{t("address") || "Address"}</Label>
                        <Input
                          id="address"
                          data-testid="input-profile-address"
                          {...profileForm.register("address")}
                          placeholder={t("address") || "Address"}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="country" className="font-semibold">{t("country")}</Label>
                        <SearchableSelect
                          options={[
                            ...(countries.length > 0
                              ? countries.map(c => ({ value: c.name, label: c.name }))
                              : WORLD_COUNTRIES.map(name => ({ value: name, label: name }))
                            )
                          ]}
                          value={profileForm.watch("countryId") || ""}
                          onValueChange={(value) => profileForm.setValue("countryId", value)}
                          placeholder={t("selectCountry") || "Select Country"}
                          searchPlaceholder="Search country..."
                          allLabel="Select Country"
                          contentWidth="w-[280px]"
                          data-testid="select-profile-country"
                        />
                      </div>

                      <Button
                        type="submit"
                        data-testid="button-update-profile"
                        disabled={updateProfileMutation.isPending}
                      >
                        {updateProfileMutation.isPending ? t("loading") : t("update")}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="update-password">
                    <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="currentPassword" className="font-semibold">{t("currentPassword")}</Label>
                        <Input
                          id="currentPassword"
                          type="password"
                          data-testid="input-current-password"
                          {...passwordForm.register("currentPassword")}
                          placeholder={t("enterCurrentPassword")}
                        />
                        {passwordForm.formState.errors.currentPassword && (
                          <p className="text-sm text-destructive">
                            {passwordForm.formState.errors.currentPassword.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="newPassword" className="font-semibold">{t("newPassword")}</Label>
                        <Input
                          id="newPassword"
                          type="password"
                          data-testid="input-new-password"
                          {...passwordForm.register("newPassword")}
                          placeholder={t("enterNewPassword")}
                        />
                        {passwordForm.formState.errors.newPassword && (
                          <p className="text-sm text-destructive">
                            {passwordForm.formState.errors.newPassword.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword" className="font-semibold">{t("confirmPassword")}</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          data-testid="input-confirm-password"
                          {...passwordForm.register("confirmPassword")}
                          placeholder={t("confirmNewPassword")}
                        />
                        {passwordForm.formState.errors.confirmPassword && (
                          <p className="text-sm text-destructive">
                            {passwordForm.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>

                      <Button
                        type="submit"
                        data-testid="button-update-password"
                        disabled={updatePasswordMutation.isPending}
                      >
                        {updatePasswordMutation.isPending ? t("loading") : t("update")}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </div>
      </motion.div>
    </MainLayout>
  );
}
