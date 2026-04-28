import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { getUsdToEgpRate, convertUsdToEgp } from "../exchange-rate";
import { insertCountrySchema } from "@shared/schema";

export function registerDashboardRoutes(router: Router) {
  router.get("/stats", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    const sessionRole = req.session.userRole;
    const isAdmin = sessionRole === "admin";
    const isTester = sessionRole === "tester";

    let stats;
    let smsNumbersCount = 0;

    if (isAdmin) {
      stats = await storage.getMessageStatsFromOwnership({ excludeTest: true });
      if (stats.today === 0 && stats.yesterday === 0 && stats.week === 0) {
        stats = await storage.getMessageStats(undefined);
      }
      smsNumbersCount = (await storage.getPhoneNumbers()).length;
    } else if (isTester) {
      stats = await storage.getMessageStatsFromOwnership({ ownerUserId: sessionUserId!, ownerRole: "TEST" });
      smsNumbersCount = (await storage.getSmsNumbersByUser(sessionUserId!)).length;
    } else if (sessionRole === "agent") {
      stats = await storage.getMessageStatsFromOwnership({ agentId: sessionUserId!, includeAgentOwn: true });
      const allAssignments = await storage.getNumberAssignmentsForAgentAndClients(sessionUserId!);
      smsNumbersCount = allAssignments.filter(a => !a.removedAt).length;
      const [monthPayment, totalWithdrawn] = await Promise.all([
        storage.getMonthlyPayout({ agentId: sessionUserId!, includeAgentOwn: true }),
        storage.getTotalApprovedWithdrawals(sessionUserId!),
      ]);
      const netBalance = Math.max(0, monthPayment - totalWithdrawn);
      return res.json({ ...stats, smsNumbers: smsNumbersCount, monthPayment: Math.round(netBalance * 100) / 100 });
    } else if (sessionRole === "client") {
      stats = await storage.getMessageStatsFromOwnership({ clientId: sessionUserId!, ownerRole: "CLIENT" });
      const allNumbers = await storage.getSmsNumbers();
      smsNumbersCount = allNumbers.filter(n => n.clientId === sessionUserId && !n.deletedAt).length;
      const monthPayment = await storage.getMonthlyPayout({ clientId: sessionUserId! });
      return res.json({ ...stats, smsNumbers: smsNumbersCount, monthPayment: Math.round(monthPayment * 100) / 100 });
    } else {
      stats = await storage.getMessageStatsFromOwnership({ ownerUserId: sessionUserId! });
      smsNumbersCount = (await storage.getSmsNumbersByUser(sessionUserId!)).length;
    }

    return res.json({ ...stats, smsNumbers: smsNumbersCount });
  });

  router.get("/chart-data", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    const sessionRole = req.session.userRole;

    let chartData;
    if (sessionRole === "admin") {
      chartData = await storage.getChartDataFromOwnership({ excludeTest: true });
      if (!chartData.some(d => d.count > 0)) chartData = await storage.getChartData(undefined);
    } else if (sessionRole === "tester") {
      chartData = await storage.getChartDataFromOwnership({ ownerUserId: sessionUserId!, ownerRole: "TEST" });
    } else if (sessionRole === "agent") {
      chartData = await storage.getChartDataFromOwnership({ agentId: sessionUserId!, includeAgentOwn: true });
    } else if (sessionRole === "client") {
      chartData = await storage.getChartDataFromOwnership({ clientId: sessionUserId!, ownerRole: "CLIENT" });
    } else {
      chartData = await storage.getChartDataFromOwnership({ ownerUserId: sessionUserId! });
    }

    return res.json(chartData);
  });

  router.get("/exchange-rate", requireAuth, async (_req, res) => {
    const rate = await getUsdToEgpRate();
    return res.json({ usdToEgp: rate, updatedAt: new Date().toISOString() });
  });

  router.get("/dashboard-stats", requireAdmin, async (_req, res) => {
    const dashStats = await storage.getDashboardStats();
    const rate = await getUsdToEgpRate();
    return res.json({ ...dashStats, exchangeRate: rate, estimatedProfitEgp: convertUsdToEgp(dashStats.estimatedProfit, rate) });
  });

  router.get("/admin-dashboard-stats", requireAdmin, async (req, res) => {
    const sessionRole = req.session.userRole;
    const sessionUserId = req.session.userId;
    const rate = await getUsdToEgpRate();

    if (sessionRole === "tester") {
      const testerStats = await storage.getMessageStatsFromOwnership({ ownerUserId: sessionUserId!, ownerRole: "TEST" });
      return res.json({
        smsToday: testerStats.today,
        yesterdaySms: testerStats.yesterday,
        smsThisWeek: testerStats.week,
        paymentThisMonth: 0,
        exchangeRate: rate,
        paymentThisMonthEgp: 0,
        weeklyReports: [],
      });
    }

    const stats = await storage.getAdminDashboardStats();
    return res.json({
      ...stats,
      exchangeRate: rate,
      paymentThisMonthEgp: convertUsdToEgp(stats.paymentThisMonth, rate),
      weeklyReports: stats.weeklyReports.map(w => ({ ...w, paymentEgp: convertUsdToEgp(w.payment, rate) })),
    });
  });

  router.get("/countries", requireAuth, async (_req, res) => {
    res.json(await storage.getCountries());
  });

  router.post("/seed-countries", requireAdmin, async (_req, res) => {
    const allCountries = [
      { name: "Afghanistan", code: "AF", price: "5" }, { name: "Albania", code: "AL", price: "6" },
      { name: "Algeria", code: "DZ", price: "7" }, { name: "Andorra", code: "AD", price: "8" },
      { name: "Angola", code: "AO", price: "5" }, { name: "Argentina", code: "AR", price: "8" },
      { name: "Armenia", code: "AM", price: "6" }, { name: "Australia", code: "AU", price: "12" },
      { name: "Austria", code: "AT", price: "10" }, { name: "Azerbaijan", code: "AZ", price: "6" },
      { name: "Bahrain", code: "BH", price: "12" }, { name: "Bangladesh", code: "BD", price: "5" },
      { name: "Belarus", code: "BY", price: "7" }, { name: "Belgium", code: "BE", price: "10" },
      { name: "Benin", code: "BJ", price: "5" }, { name: "Bolivia", code: "BO", price: "6" },
      { name: "Bosnia and Herzegovina", code: "BA", price: "7" }, { name: "Botswana", code: "BW", price: "6" },
      { name: "Brazil", code: "BR", price: "9" }, { name: "Bulgaria", code: "BG", price: "7" },
      { name: "Cambodia", code: "KH", price: "5" }, { name: "Cameroon", code: "CM", price: "5" },
      { name: "Canada", code: "CA", price: "10" }, { name: "Chile", code: "CL", price: "8" },
      { name: "China", code: "CN", price: "10" }, { name: "Colombia", code: "CO", price: "7" },
      { name: "Costa Rica", code: "CR", price: "7" }, { name: "Croatia", code: "HR", price: "8" },
      { name: "Cyprus", code: "CY", price: "9" }, { name: "Czech Republic", code: "CZ", price: "9" },
      { name: "Denmark", code: "DK", price: "11" }, { name: "Dominican Republic", code: "DO", price: "7" },
      { name: "Ecuador", code: "EC", price: "6" }, { name: "Egypt", code: "EG", price: "8" },
      { name: "El Salvador", code: "SV", price: "6" }, { name: "Estonia", code: "EE", price: "9" },
      { name: "Ethiopia", code: "ET", price: "5" }, { name: "Finland", code: "FI", price: "11" },
      { name: "France", code: "FR", price: "11" }, { name: "Georgia", code: "GE", price: "6" },
      { name: "Germany", code: "DE", price: "11" }, { name: "Ghana", code: "GH", price: "5" },
      { name: "Greece", code: "GR", price: "9" }, { name: "Guatemala", code: "GT", price: "6" },
      { name: "Honduras", code: "HN", price: "6" }, { name: "Hungary", code: "HU", price: "8" },
      { name: "Iceland", code: "IS", price: "12" }, { name: "India", code: "IN", price: "7" },
      { name: "Indonesia", code: "ID", price: "7" }, { name: "Iran", code: "IR", price: "8" },
      { name: "Iraq", code: "IQ", price: "8" }, { name: "Ireland", code: "IE", price: "11" },
      { name: "Israel", code: "IL", price: "12" }, { name: "Italy", code: "IT", price: "10" },
      { name: "Japan", code: "JP", price: "13" }, { name: "Jordan", code: "JO", price: "10" },
      { name: "Kazakhstan", code: "KZ", price: "7" }, { name: "Kenya", code: "KE", price: "6" },
      { name: "Kuwait", code: "KW", price: "13" }, { name: "Latvia", code: "LV", price: "9" },
      { name: "Lebanon", code: "LB", price: "10" }, { name: "Libya", code: "LY", price: "8" },
      { name: "Lithuania", code: "LT", price: "9" }, { name: "Luxembourg", code: "LU", price: "12" },
      { name: "Malaysia", code: "MY", price: "8" }, { name: "Malta", code: "MT", price: "9" },
      { name: "Mexico", code: "MX", price: "8" }, { name: "Moldova", code: "MD", price: "6" },
      { name: "Morocco", code: "MA", price: "8" }, { name: "Netherlands", code: "NL", price: "11" },
      { name: "New Zealand", code: "NZ", price: "11" }, { name: "Nigeria", code: "NG", price: "6" },
      { name: "Norway", code: "NO", price: "12" }, { name: "Oman", code: "OM", price: "12" },
      { name: "Pakistan", code: "PK", price: "6" }, { name: "Palestine", code: "PS", price: "8" },
      { name: "Panama", code: "PA", price: "7" }, { name: "Peru", code: "PE", price: "7" },
      { name: "Philippines", code: "PH", price: "7" }, { name: "Poland", code: "PL", price: "9" },
      { name: "Portugal", code: "PT", price: "10" }, { name: "Qatar", code: "QA", price: "14" },
      { name: "Romania", code: "RO", price: "8" }, { name: "Russia", code: "RU", price: "9" },
      { name: "Saudi Arabia", code: "SA", price: "15" }, { name: "Serbia", code: "RS", price: "7" },
      { name: "Singapore", code: "SG", price: "12" }, { name: "Slovakia", code: "SK", price: "9" },
      { name: "Slovenia", code: "SI", price: "9" }, { name: "South Africa", code: "ZA", price: "8" },
      { name: "South Korea", code: "KR", price: "12" }, { name: "Spain", code: "ES", price: "10" },
      { name: "Sri Lanka", code: "LK", price: "6" }, { name: "Sweden", code: "SE", price: "11" },
      { name: "Switzerland", code: "CH", price: "13" }, { name: "Syria", code: "SY", price: "7" },
      { name: "Taiwan", code: "TW", price: "11" }, { name: "Tanzania", code: "TZ", price: "5" },
      { name: "Thailand", code: "TH", price: "8" }, { name: "Tunisia", code: "TN", price: "7" },
      { name: "Turkey", code: "TR", price: "9" }, { name: "Ukraine", code: "UA", price: "7" },
      { name: "United Arab Emirates", code: "AE", price: "14" }, { name: "United Kingdom", code: "UK", price: "12" },
      { name: "United States", code: "US", price: "10" }, { name: "Uruguay", code: "UY", price: "8" },
      { name: "Uzbekistan", code: "UZ", price: "5" }, { name: "Venezuela", code: "VE", price: "6" },
      { name: "Vietnam", code: "VN", price: "6" }, { name: "Yemen", code: "YE", price: "6" },
      { name: "Zambia", code: "ZM", price: "5" }, { name: "Zimbabwe", code: "ZW", price: "5" },
    ];

    const existingCodes = new Set((await storage.getCountries()).map(c => c.code));
    let addedCount = 0;
    for (const country of allCountries) {
      if (!existingCodes.has(country.code)) {
        await storage.createCountry(country);
        addedCount++;
      }
    }
    return res.json({ message: `Added ${addedCount} new countries`, total: allCountries.length });
  });

  router.post("/admin/countries", requireAdmin, async (req, res) => {
    const { adminId, ...countryData } = req.body;
    if (!adminId) return res.status(401).json({ message: "Unauthorized" });
    const adminUser = await storage.getUser(adminId);
    if (!adminUser || !["admin", "tester"].includes(adminUser.role as string)) {
      return res.status(403).json({ message: "Admin access required" });
    }
    const data = insertCountrySchema.parse(countryData);
    return res.json(await storage.createCountry(data));
  });
}
