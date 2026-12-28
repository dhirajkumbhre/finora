import { LegalShell } from '@/components/layout/PublicLayout';

export function Privacy() {
  return (
    <LegalShell title="Privacy Policy" updated="1 January 2026">
      <p>Finora is a personal-finance tracker. This policy explains what data the app handles and how it is protected. It is a template for a portfolio project: have it reviewed by a legal professional before running Finora as a commercial service.</p>
      <section><h2>What we collect</h2><ul>
        <li>Account data: your email address, display name and optional profile image URL, managed through Firebase Authentication.</li>
        <li>Financial data you enter: transactions, accounts, categories, budgets, goals and recurring schedules.</li>
        <li>Preferences: currency, time zone, date format, theme and notification settings.</li>
      </ul></section>
      <section><h2>How it is used and stored</h2><p>Your data is used only to provide the features of the app. It is stored in Google Cloud Firestore under your own user record. Browsers cannot read or write that data directly: every request goes through the Finora API, which verifies your sign-in and only ever returns your own records.</p></section>
      <section><h2>What we do not do</h2><ul><li>We do not sell your data.</li><li>We do not show advertising or use third-party analytics trackers.</li><li>We do not log request bodies, tokens or financial amounts on the server.</li></ul></section>
      <section><h2>Your choices</h2><p>You can edit your profile and settings at any time, export your transactions as CSV from the Reports page, and permanently delete your account and all of its data from Settings.</p></section>
      <section><h2>Service providers</h2><p>Firebase (Google) for authentication and database, Vercel for hosting the website and Render for hosting the API.</p></section>
    </LegalShell>
  );
}

export function Terms() {
  return (
    <LegalShell title="Terms and Conditions" updated="1 January 2026">
      <p>By creating an account you agree to these terms. They are a template for a portfolio project and should be reviewed by a legal professional before commercial use.</p>
      <section><h2>Using Finora</h2><p>Finora helps you record and understand your own finances. You are responsible for the accuracy of the data you enter and for keeping your sign-in credentials secure.</p></section>
      <section><h2>Not financial advice</h2><p>Finora provides tracking and reporting tools only. Nothing in the app is investment, tax, legal or accounting advice. Balances and reports are calculated from the entries you make and may differ from your bank&apos;s records.</p></section>
      <section><h2>Acceptable use</h2><p>Do not attempt to access other users&apos; data, disrupt the service, or use it for unlawful activity. Accounts that abuse the service may be suspended.</p></section>
      <section><h2>Availability and liability</h2><p>The service is provided &quot;as is&quot; without warranty. Free hosting tiers may sleep or be interrupted. To the extent permitted by law, the maintainers are not liable for losses arising from use of the app.</p></section>
      <section><h2>Ending your account</h2><p>You can delete your account and data at any time from Settings. Deletion is permanent.</p></section>
    </LegalShell>
  );
}
