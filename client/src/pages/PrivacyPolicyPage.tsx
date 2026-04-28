import { useLanguage } from "@/contexts/LanguageContext";
import { ShieldCheck, FileText, Lock, Eye, Network } from "lucide-react";
import { Footer } from "@/components/Footer";

export default function PrivacyPolicyPage() {
  const { isRTL } = useLanguage();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 container max-w-4xl px-4 md:px-6 py-12 lg:py-20 mx-auto">
        
        <div className="mb-12 text-center">
          <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
            <ShieldCheck className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight mb-4">
            {isRTL ? "سياسة الخصوصية" : "Privacy Policy"}
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {isRTL 
              ? "نحن نحمي بياناتك ونلتزم بأعلى معايير الأمان العالمية في معالجة إرسال واستقبال الرسائل." 
              : "We protect your data and adhere to the highest global security standards in processing SMS traffic."}
          </p>
        </div>

        <div className="space-y-12">
          {/* Section 1 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <Eye className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "1. جمع البيانات" : "1. Data Collection"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "نقوم بجمع بيانات الاتصال الأساسية، ومعلومات تسجيل الدخول، وسجلات إرسال الرسائل (CDR) لضمان جودة الخدمة وتقديم تقارير دقيقة لمنظومتك. لا نقوم بالوصول إلى محتوى رسائلك الشخصية إلا للأغراض التقنية والفنية المتعلقة بالتوجيه."
                : "We collect basic contact data, login information, and Call Detail Records (CDR) to ensure service quality and provide accurate reporting. We do not access the content of your personal messages except for technical routing purposes."}
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <Lock className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "2. أمن وسرية المعلومات" : "2. Information Security"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "تستخدم منصتنا تشفير AES ثنائي الأطراف في معالجة وتخزين البيانات الحساسة (مثل كلمات المرور ومفاتيح الـ API). يتم مراقبة الاتصالات وتأمينها عبر بروتوكولات HTTPS و TLS المتقدمة لحماية حركة مرور (Traffic) المنصة الخاصة بك."
                : "Our platform uses AES encryption to process and store sensitive data (like passwords and API keys). Connections are monitored and secured via advanced HTTPS and TLS protocols to protect your traffic."}
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <Network className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "3. مشاركة البيانات مع الأطراف الثالثة" : "3. Third-Party Data Sharing"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "لا نقوم ببيع أو مشاركة بيانات عملائك أو سجلات الأرقام لأي أطراف إعلانية خارجية. المشاركة الوحيدة تتم تقنياً مع مزودي خدمات الاتصال (SMPP/HTTP Providers) لإتمام عملية توصيل الرسائل النصية إلى وجهتها النهائية."
                : "We do not sell or share your clients' data or number records with external advertising parties. The only sharing takes place technically with telecom aggregators (SMPP/HTTP Providers) to complete the SMS delivery process."}
            </p>
          </section>

          {/* Section 4 */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">{isRTL ? "4. التزام القوانين المحلیة" : "4. Local Law Compliance"}</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {isRTL 
                ? "نلتزم بلوائح الخصوصية والاتصالات العالمية (مثل GDPR). نحتفظ بالحق في توفير السجلات للسلطات القانونية في حال وجود بلاغات رسمية عن إساءة استخدام المنصة لإرسال رسائل احتيالية أو Spam."
                : "We comply with global privacy and telecommunication regulations (e.g. GDPR). We reserve the right to provide records to legal authorities in case of official reports regarding platform abuse or Spam messages."}
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
