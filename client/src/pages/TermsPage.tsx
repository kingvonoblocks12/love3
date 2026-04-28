import { useLanguage } from "@/contexts/LanguageContext";
import { ScrollText, Scale, AlertTriangle, AlertCircle } from "lucide-react";
import { Footer } from "@/components/Footer";

export default function TermsPage() {
  const { isRTL } = useLanguage();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 container max-w-4xl px-4 md:px-6 py-12 lg:py-20 mx-auto">
        
        <div className="mb-12 text-center">
          <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
            <ScrollText className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight mb-4">
            {isRTL ? "شروط الاستخدام" : "Terms of Service"}
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {isRTL 
              ? "الرجاء قراءة هذه الشروط والأحكام بعناية قبل استخدام منصة Express sms." 
              : "Please read these terms and conditions carefully before using the Express sms Platform."}
          </p>
        </div>

        <div className="space-y-12">
          {/* Section 1 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <Scale className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "1. قبول الشروط" : "1. Acceptance of Terms"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "بمجرد تسجيلك الدخول واستخدامك لخدمات الـ SMS، الإرساليات (Campaigns)، أو بيع الأرقام في المنصة، فإنك توافق التزاماً قانونياً بكافة بنود وشروط الاستخدام الموضحة هنا. في حال عدم موافقتك، نرجو التوقف عن استخدام المنصة."
                : "By accessing and using our SMS services, campaigns, or number routing sales, you are agreeing to be bound by these Terms of Service. If you do not agree with any of these terms, you are prohibited from using this Platform."}
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "2. الاستخدام المسموح والمحظور" : "2. Permitted & Prohibited Uses"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "يُسمح باستخدام واجهاتنا البرمجية (APIs) للإرساليات النظيفة والإشعارات. يُمنع منعاً باتاً إرسال رسائل التلصص (Phishing)، الرسائل المزعجة (Spam)، أو استخدام المنصة في النصب والاحتيال المالي. سيتم إيقاف حسابك فوراً دون استرداد الأرصدة حال ارتكابك هذه المخالفات."
                : "APIs must be used for clean routing and standard notifications. Sending Phishing messages, Spam, or utilizing the platform for financial fraud is strictly prohibited. Your account will be terminated without refund upon violation."}
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "3. الأرصدة والمبالغ المستردة" : "3. Balances & Refunds"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "الأرصدة المضافة عبر طرق الدفع المختلفة أو تحويلات المناديب تعتبر غير قابلة للاسترداد (Non-refundable) إلا في حالات الأخطاء التقنية الجسيمة من جانبنا التي تمنعك من استخدام المنصة بشكل كامل ولمدة تتجاوز 48 ساعة متواصلة."
                : "Balances added via payment gateways or agent transfers are non-refundable except in cases of catastrophic technical failures on our end that prevent usage entirely for over 48 consecutive hours."}
            </p>
          </section>

        </div>
      </main>
      <Footer />
    </div>
  );
}
