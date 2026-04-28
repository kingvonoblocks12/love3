import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  FileText, Shield, Check, X, Clock, CheckCircle, XCircle, 
  User as UserIcon, Mail, Key, MapPin, Loader2 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import type { NumberRequest, Country, User, ActivationCode } from "@shared/schema";

interface NumberRequestWithDetails extends NumberRequest {
  user?: User;
  country?: Country;
  activationCode?: ActivationCode;
}

export default function AdminOrderNumbers() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: requests, isLoading } = useQuery<NumberRequest[]>({
    queryKey: [`/api/admin/number-requests?adminId=${user?.id}`],
    enabled: !!user?.id && (user?.role === "admin" || user?.role === "tester"),
  });

  const { data: countries } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
  });

  const { data: users } = useQuery<User[]>({
    queryKey: [`/api/admin/all-users?adminId=${user?.id}`],
    enabled: !!user?.id && (user?.role === "admin" || user?.role === "tester"),
  });

  const { data: activationCodes } = useQuery<ActivationCode[]>({
    queryKey: [`/api/admin/activation-codes?adminId=${user?.id}`],
    enabled: !!user?.id && (user?.role === "admin" || user?.role === "tester"),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiRequest("PATCH", `/api/admin/number-requests/${id}`, {
        adminId: user?.id,
        status,
      });
      return response.json();
    },
    onSuccess: (_, { status }) => {
      toast({
        title: "Success",
        description: status === "approved" ? "Request approved and numbers assigned" : "Request rejected",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/admin/number-requests?adminId=${user?.id}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/countries"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const getCountryName = (countryId: string | null) => {
    if (!countryId) return "-";
    return countries?.find(c => c.id === countryId)?.name || "-";
  };

  const getUserDetails = (userId: string | null) => {
    if (!userId) return null;
    return users?.find(u => u.id === userId);
  };

  const getUserActivationCode = (userId: string | null) => {
    if (!userId) return null;
    const userDetails = users?.find(u => u.id === userId);
    if (!userDetails?.activationCode) return null;
    return activationCodes?.find(c => c.code === userDetails.activationCode);
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" />{t("approved")}</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />{t("rejected")}</Badge>;
      default:
        return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"><Clock className="h-3 w-3 mr-1" />{t("pending")}</Badge>;
    }
  };

  if (user?.role !== "admin" && user?.role !== "tester") {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Card className="w-full max-w-md">
            <CardContent className="pt-6 text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Admin access required</p>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 lg:space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 flex-wrap"
        >
          <div className="p-3 rounded-xl bg-primary/10">
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold">{t("orderNumbers")}</h1>
            <p className="text-muted-foreground">Manage number requests</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
              <CardTitle className="flex items-center gap-2 flex-wrap">
                <FileText className="h-5 w-5" />
                Number Requests
              </CardTitle>
              <span className="text-sm text-muted-foreground">
                {requests?.length || 0} requests
              </span>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : !requests || requests.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No pending requests</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {requests.map((req, index) => {
                    const userDetails = getUserDetails(req.userId);
                    const userCode = getUserActivationCode(req.userId);
                    
                    return (
                      <motion.div
                        key={req.id}
                        initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex flex-col lg:flex-row gap-4">
                          <div className="flex-1 space-y-3">
                            <div className="flex items-center justify-between gap-4 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <MapPin className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium">{getCountryName(req.countryId)}</span>
                                <span className="text-lg font-bold text-primary">x{req.quantity}</span>
                              </div>
                              {getStatusBadge(req.status)}
                            </div>
                            
                            {userDetails && (
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                                  <span>{userDetails.firstName} {userDetails.secondName}</span>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Mail className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-muted-foreground">{userDetails.email}</span>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Key className="h-4 w-4 text-muted-foreground" />
                                  <span className="font-mono text-xs">{userDetails.activationCode || "-"}</span>
                                </div>
                              </div>
                            )}
                            
                            <div className="text-xs text-muted-foreground">
                              {req.createdAt ? format(new Date(req.createdAt), "yyyy-MM-dd HH:mm") : "-"}
                            </div>
                          </div>
                          
                          {req.status === "pending" && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => updateStatusMutation.mutate({ id: req.id, status: "approved" })}
                                disabled={updateStatusMutation.isPending}
                                data-testid={`button-approve-${req.id}`}
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <Check className="h-4 w-4 mr-1" />
                                    Approve
                                  </>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => updateStatusMutation.mutate({ id: req.id, status: "rejected" })}
                                disabled={updateStatusMutation.isPending}
                                data-testid={`button-reject-${req.id}`}
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <X className="h-4 w-4 mr-1" />
                                    Reject
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}
