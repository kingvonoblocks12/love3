import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Wallet, Users, DollarSign, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface SettingsSummary {
  profit: { usd: string; egp: string };
  totalPayout: { usd: string; egp: string };
  totalClientPayout: { usd: string; egp: string };
  totalAgentBalances: { usd: string; egp: string };
  totalWithdrawn: { usd: string; egp: string };
  remaining: { usd: string; egp: string };
  adminCount: number;
  perAdmin: { usd: string; egp: string };
  admins: Array<{ id: string; name: string; shareUsd: string; shareEgp: string }>;
}

function useSettingsSummary() {
  const { user } = useAuth();
  return useQuery<SettingsSummary>({
    queryKey: [`/api/admin/settings-summary?adminId=${user?.id}`],
    enabled: !!user && (user.role === "admin" || user.role === "tester"),
  });
}

function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  if (!user || (user.role !== "admin" && user.role !== "tester")) {
    return (
      <MainLayout>
        <div className="p-3 lg:p-6">
          <p className="text-muted-foreground">{t("noDataAvailable")}</p>
        </div>
      </MainLayout>
    );
  }
  return <>{children}</>;
}

function LoadingState() {
  return (
    <MainLayout>
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </MainLayout>
  );
}

export function ProfitLossPage() {
  const { t } = useLanguage();
  const { data, isLoading } = useSettingsSummary();

  if (isLoading) return <LoadingState />;

  const profitUsd = parseFloat(data?.profit.usd || "0");
  const profitEgp = parseFloat(data?.profit.egp || "0");

  return (
    <AdminGuard>
      <MainLayout>
        <div className="p-3 md:p-4 lg:p-6 space-y-4 lg:space-y-6">
          <h1 className="text-xl font-bold" data-testid="text-profit-loss-title">{t("profitLossCalculation")}</h1>

          <Card data-testid="card-profit-loss">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 flex-wrap">
                {profitUsd >= 0 ? <TrendingUp className="h-5 w-5 text-green-500" /> : <TrendingDown className="h-5 w-5 text-red-500" />}
                {t("profitLossCalculation")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm text-muted-foreground">{t("totalClientPayout")}</span>
                    <span className="font-medium" data-testid="text-client-payout-usd">${data?.totalClientPayout.usd || "0.00"}</span>
                  </div>
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm text-muted-foreground">{t("totalAgentPayout")}</span>
                    <span className="font-medium" data-testid="text-agent-payout-usd">${data?.totalPayout.usd || "0.00"}</span>
                  </div>
                  <div className="border-t pt-2 flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm font-semibold">{t("profitUsd")}</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-bold text-lg ${profitUsd >= 0 ? "text-green-500" : "text-red-500"}`} data-testid="text-profit-usd">
                        ${data?.profit.usd || "0.00"}
                      </span>
                      <Badge variant={profitUsd >= 0 ? "default" : "destructive"} className="text-xs">
                        {profitUsd >= 0 ? t("profitIndicator") : t("lossIndicator")}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm text-muted-foreground">{t("totalClientPayout")}</span>
                    <span className="font-medium" data-testid="text-client-payout-egp">EGP {data?.totalClientPayout.egp || "0.00"}</span>
                  </div>
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm text-muted-foreground">{t("totalAgentPayout")}</span>
                    <span className="font-medium" data-testid="text-agent-payout-egp">EGP {data?.totalPayout.egp || "0.00"}</span>
                  </div>
                  <div className="border-t pt-2 flex items-center justify-between flex-wrap gap-1">
                    <span className="text-sm font-semibold">{t("profitEgp")}</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-bold text-lg ${profitEgp >= 0 ? "text-green-500" : "text-red-500"}`} data-testid="text-profit-egp">
                        EGP {data?.profit.egp || "0.00"}
                      </span>
                      <Badge variant={profitEgp >= 0 ? "default" : "destructive"} className="text-xs">
                        {profitEgp >= 0 ? t("profitIndicator") : t("lossIndicator")}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    </AdminGuard>
  );
}

export function RemainingAfterWithdrawalsPage() {
  const { t } = useLanguage();
  const { data, isLoading } = useSettingsSummary();

  if (isLoading) return <LoadingState />;

  const remainingUsd = parseFloat(data?.remaining.usd || "0");
  const remainingEgp = parseFloat(data?.remaining.egp || "0");

  return (
    <AdminGuard>
      <MainLayout>
        <div className="p-3 md:p-4 lg:p-6 space-y-4 lg:space-y-6">
          <h1 className="text-xl font-bold" data-testid="text-remaining-title">{t("remainingAfterWithdrawals")}</h1>

          <Card data-testid="card-remaining-balance">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 flex-wrap">
                <Wallet className="h-5 w-5 text-primary" />
                {t("remainingAfterWithdrawals")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <span className="text-sm text-muted-foreground">{t("totalAgentBalances")}</span>
                  <div className="flex flex-col gap-1">
                    <span className="font-medium" data-testid="text-total-balance-usd">${data?.totalAgentBalances.usd || "0.00"}</span>
                    <span className="font-medium" data-testid="text-total-balance-egp">EGP {data?.totalAgentBalances.egp || "0.00"}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-muted-foreground">{t("totalWithdrawn")}</span>
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-red-500" data-testid="text-total-withdrawn-usd">-${data?.totalWithdrawn.usd || "0.00"}</span>
                    <span className="font-medium text-red-500" data-testid="text-total-withdrawn-egp">-EGP {data?.totalWithdrawn.egp || "0.00"}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-muted-foreground">{t("remainingBalance")}</span>
                  <div className="flex flex-col gap-1">
                    <span className={`font-bold text-lg ${remainingUsd >= 0 ? "text-green-500" : "text-red-500"}`} data-testid="text-remaining-usd">
                      ${data?.remaining.usd || "0.00"}
                    </span>
                    <span className={`font-bold text-lg ${remainingEgp >= 0 ? "text-green-500" : "text-red-500"}`} data-testid="text-remaining-egp">
                      EGP {data?.remaining.egp || "0.00"}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    </AdminGuard>
  );
}

export function AdminDistributionPage() {
  const { t } = useLanguage();
  const { data, isLoading } = useSettingsSummary();

  if (isLoading) return <LoadingState />;

  return (
    <AdminGuard>
      <MainLayout>
        <div className="p-3 md:p-4 lg:p-6 space-y-4 lg:space-y-6">
          <h1 className="text-xl font-bold" data-testid="text-distribution-title">{t("adminDistribution")}</h1>

          <Card data-testid="card-admin-distribution">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 flex-wrap">
                <Users className="h-5 w-5 text-primary" />
                {t("adminDistribution")}
              </CardTitle>
              <Badge variant="secondary" className="text-xs">
                {data?.adminCount || 0} {t("adminMember")}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("adminMember")}</TableHead>
                      <TableHead className="text-center">{t("shareUsd")}</TableHead>
                      <TableHead className="text-center">{t("shareEgp")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.admins && data.admins.length > 0 ? (
                      data.admins.map((admin) => (
                        <TableRow key={admin.id} data-testid={`row-admin-${admin.id}`}>
                          <TableCell className="font-medium">{admin.name}</TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              <DollarSign className="h-3 w-3 text-muted-foreground" />
                              <span data-testid={`text-admin-share-usd-${admin.id}`}>{admin.shareUsd}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <span data-testid={`text-admin-share-egp-${admin.id}`}>EGP {admin.shareEgp}</span>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                          {t("noDataAvailable")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-3 text-xs text-muted-foreground">
                {t("equalShare")}
              </div>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    </AdminGuard>
  );
}

export default ProfitLossPage;