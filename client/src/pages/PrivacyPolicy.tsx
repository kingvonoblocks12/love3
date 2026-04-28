import React from "react";

export default function PrivacyPolicy() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-6">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">1. Information We Collect</h2>
        <p className="text-muted-foreground">
          We collect information you provide directly to us, including name, email address,
          phone number, and usage data when you use our SMS services.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">2. How We Use Information</h2>
        <p className="text-muted-foreground">
          We use collected information to provide, maintain, and improve our services,
          process transactions, send service notifications, and comply with legal obligations.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">3. Data Retention</h2>
        <p className="text-muted-foreground">
          We retain your data for as long as your account is active or as needed to provide
          services. You may request deletion of your data at any time.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">4. Contact Us</h2>
        <p className="text-muted-foreground">
          For privacy inquiries, contact us at: <a href="mailto:support@expresssms.com" className="text-primary underline">support@expresssms.com</a>
        </p>
      </section>
    </div>
  );
}
