import { motion } from "framer-motion";
import { MainLayout } from "@/components/MainLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import type { CreditRequest, User, PaymentMethod } from "@shared/schema";

export default function TransactionHistoryPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  
  const isAdmin = user?.role === "admin" || user?.role === "tester";

  const { data: creditRequests, isLoading: isLoadingRequests } = useQuery<CreditRequest[]>({
    queryKey: isAdmin ? ['/api/credit-requests'] : ['/api/credit-requests/user', user?.id],
    queryFn: async () => {
      const url = isAdmin ? '/api/credit-requests' : `/api/credit-requests/user/${user?.id}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    enabled: !!user?.id,
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ['/api/users'],
    enabled: isAdmin,
  });

  const { data: paymentMethods } = useQuery<PaymentMethod[]>({
    queryKey: ['/api/payment-methods'],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest('PATCH', `/api/credit-requests/${id}/status?adminId=${user?.id}`, { status });
    },
    onSuccess: () => {
      // Invalidate both admin and user-scoped query keys
      queryClient.invalidateQueries({ queryKey: ['/api/credit-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/credit-requests/user'] });
    },
  });

  const getUserName = (userId: string) => {
    const u = users?.find(usr => usr.id === userId);
    return u ? (u.username || u.email || `${u.firstName} ${u.secondName}`) : userId;
  };

  const getPaymentMethodName = (paymentMethodId: string | null) => {
    if (!paymentMethodId) return "-";
    const pm = paymentMethods?.find(p => p.id === paymentMethodId);
    return pm ? pm.name : paymentMethodId;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30"><Clock className="h-3 w-3 mr-1" />{t("pending")}</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30"><CheckCircle className="h-3 w-3 mr-1" />{t("approved")}</Badge>;
      case "rejected":
        return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30"><XCircle className="h-3 w-3 mr-1" />{t("rejected")}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return "-";
    return formatDateTime(date);
  };

  const getCurrencySymbol = (currency: string) => {
    switch (currency) {
      case "USD": return "$";
      case "EUR": return "€";
      case "GBP": return "£";
      default: return "";
    }
  };

  if (isLoadingRequests) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
        dir={isRTL ? "rtl" : "ltr"}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <History className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold" data-testid="text-page-title">{t("transactionHistory")}</h1>
            <p className="text-xs text-muted-foreground">Credit request &amp; transaction records</p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="border-b border-border/40">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4 text-primary" />
              {t("creditRequests")}
            </CardTitle>
            <CardDescription className="text-xs">{t("creditRequestsDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {creditRequests && creditRequests.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {isAdmin && <TableHead>{t("user")}</TableHead>}
                      <TableHead>{t("amount")}</TableHead>
                      <TableHead>{t("currency")}</TableHead>
                      <TableHead>{t("paymentMethod")}</TableHead>
                      <TableHead>{t("status")}</TableHead>
                      <TableHead>{t("date")}</TableHead>
                      {isAdmin && <TableHead>{t("actions")}</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {creditRequests.map((request) => (
                      <TableRow key={request.id} data-testid={`row-credit-request-${request.id}`}>
                        {isAdmin && (
                          <TableCell className="font-medium whitespace-nowrap">
                            {getUserName(request.userId)}
                          </TableCell>
                        )}
                        <TableCell className="font-medium whitespace-nowrap">
                          {getCurrencySymbol(request.currency)}{request.amount}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{request.currency}</TableCell>
                        <TableCell className="whitespace-nowrap">{getPaymentMethodName(request.paymentMethodId)}</TableCell>
                        <TableCell>{getStatusBadge(request.status || "pending")}</TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">
                          {formatDate(request.createdAt)}
                        </TableCell>
                        {isAdmin && (
                          <TableCell>
                            {request.status === "pending" && (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                  onClick={() => updateStatusMutation.mutate({ id: request.id, status: "approved" })}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-approve-${request.id}`}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => updateStatusMutation.mutate({ id: request.id, status: "rejected" })}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-reject-${request.id}`}
                                >
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                            {request.status !== "pending" && (
                              <span className="text-muted-foreground text-sm">
                                {formatDate(request.processedAt)}
                              </span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                {t("noTransactions")}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </MainLayout>
  );
}
