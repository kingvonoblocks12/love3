import React from "react";

export default function TermsOfService() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-6">Terms of Service</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
        <p className="text-muted-foreground">
          By accessing or using Express sms, you agree to be bound by these Terms of Service.
          If you do not agree, please do not use our platform.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">2. Permitted Use</h2>
        <p className="text-muted-foreground">
          You may use our services only for lawful purposes and in accordance with applicable
          regulations. You must not use the platform for spam, fraud, or illegal messaging.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">3. Account Responsibility</h2>
        <p className="text-muted-foreground">
          You are responsible for maintaining the confidentiality of your credentials and for
          all activities that occur under your account.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">4. Termination</h2>
        <p className="text-muted-foreground">
          We reserve the right to suspend or terminate accounts that violate these terms
          without prior notice.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">5. Contact</h2>
        <p className="text-muted-foreground">
          For questions about these terms: <a href="mailto:support@expresssms.com" className="text-primary underline">support@expresssms.com</a>
        </p>
      </section>
    </div>
  );
}
