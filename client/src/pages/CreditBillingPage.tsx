import { motion } from "framer-motion";
import { Link } from "wouter";
import { MainLayout } from "@/components/MainLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, MessageCircle, Copy, ExternalLink, Wallet, DollarSign, PoundSterling, Settings, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { formatDate } from "@/lib/utils";
import type { TelegramBotConfig, CreditRequest } from "@shared/schema";

export default function CreditBillingPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin" || user?.role === "tester";

  const { data: botConfig, isLoading: isLoadingConfig } = useQuery<TelegramBotConfig | null>({
    queryKey: ['/api/telegram-bot-config'],
  });

  const { data: creditRequests } = useQuery<CreditRequest[]>({
    queryKey: ['/api/credit-requests/user', user?.id],
    enabled: !!user?.id,
  });

  const telegramBotUsername = botConfig?.botUsername ? `@${botConfig.botUsername}` : "@SMSPanelCreditBot";
  
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: t("copied"), description: t("dataCopied") });
  };

  const formatBalance = (balance: string | undefined | null) => {
    const num = parseFloat(balance || "0");
    return num.toFixed(2);
  };

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
        dir={isRTL ? "rtl" : "ltr"}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Wallet className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-page-title">{t("creditBilling")}</h1>
              <p className="text-xs text-muted-foreground">Credit balance &amp; recharge requests</p>
            </div>
          </div>
          {isAdmin && (
            <Link href="/telegram-bot-settings">
              <Button variant="outline" className="gap-2" data-testid="button-bot-settings">
                <Settings className="h-4 w-4" />
                {t("telegramBotSettings")}
              </Button>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card data-testid="card-usd-balance">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-500/10">
                  <DollarSign className="h-6 w-6 text-green-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("usdBalance")}</p>
                  <p className="text-2xl font-bold" data-testid="text-usd-balance">${formatBalance(user?.usdBalance)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card data-testid="card-egp-balance">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-amber-500/10">
                  <Wallet className="h-6 w-6 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("egpBalance")}</p>
                  <p className="text-2xl font-bold" data-testid="text-egp-balance">ج.م{formatBalance(user?.egpBalance)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              {t("telegramWithdrawal")}
            </CardTitle>
            <CardDescription>{t("telegramWithdrawalDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoadingConfig ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : !botConfig && isAdmin ? (
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 text-center">
                <p className="text-yellow-600 dark:text-yellow-400 mb-2">{t("botNotConfigured") || "Bot not configured"}</p>
                <Link href="/telegram-bot-settings">
                  <Button variant="outline" className="gap-2">
                    <Settings className="h-4 w-4" />
                    {t("configureBotNow") || "Configure Bot Now"}
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-6">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Wallet className="h-5 w-5" />
                    {t("howToWithdraw")}
                  </h3>
                  <ol className="space-y-3 list-decimal list-inside" data-testid="list-withdrawal-steps">
                    <li className="text-sm">{t("withdrawStep1")}</li>
                    <li className="text-sm">{t("withdrawStep2")}</li>
                    <li className="text-sm">{t("withdrawStep3")}</li>
                    <li className="text-sm">{t("withdrawStep4")}</li>
                  </ol>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground mb-2">{t("telegramBot")}</p>
                    <div className="flex items-center gap-2">
                      <div className="bg-primary/10 border border-primary/30 rounded-lg px-4 py-2 font-mono text-lg font-bold text-primary" data-testid="text-telegram-bot">
                        {telegramBotUsername}
                      </div>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => copyToClipboard(telegramBotUsername)}
                        data-testid="button-copy-bot"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <Button
                    className="gap-2"
                    onClick={() => window.open(`https://t.me/${telegramBotUsername.replace("@", "")}`, "_blank")}
                    data-testid="button-open-telegram"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t("openTelegram")}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>

                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">{t("requiredInfo")}</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>• {t("yourUsername")}: <span className="font-mono text-foreground">{user?.username || t("exampleUsername")}</span></li>
                    <li>• {t("uniqueCode")}: <span className="font-mono text-foreground">{user?.uniqueCode || "AGT-XXXXXXXX"}</span></li>
                  </ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              {t("transactionHistory")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {creditRequests && creditRequests.length > 0 ? (
              <div className="space-y-2">
                {creditRequests.map((request) => (
                  <div key={request.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div>
                      <p className="font-medium">{request.amount} {request.currency}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(request.createdAt)}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      request.status === 'approved' ? 'bg-green-500/20 text-green-600' :
                      request.status === 'rejected' ? 'bg-red-500/20 text-red-600' :
                      'bg-yellow-500/20 text-yellow-600'
                    }`}>
                      {request.status}
                    </span>
                  </div>
                ))}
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
