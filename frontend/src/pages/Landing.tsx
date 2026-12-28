import { ArrowRight, BarChart3, Lock, PiggyBank, Repeat, ShieldCheck, Target, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicFooter, PublicHeader } from '@/components/layout/PublicLayout';

const FEATURES = [
  { icon: Wallet, title: 'Every account in one place', text: 'Cash, bank, savings and credit cards with balances that always add up to your transactions.' },
  { icon: PiggyBank, title: 'Budgets that warn you', text: 'Monthly and category budgets with alerts at 80% and when you go over.' },
  { icon: Target, title: 'Savings goals', text: 'Track an emergency fund, a laptop or a trip with contributions and milestones.' },
  { icon: Repeat, title: 'Recurring transactions', text: 'Rent, salary and subscriptions are added for you, never twice.' },
  { icon: BarChart3, title: 'Clear reports', text: 'Income vs expenses, category breakdowns, savings rate and one-click CSV export.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Sign-in by Firebase; your data is only reachable through a verified, user-scoped API.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 text-center sm:px-6 sm:pt-20">
          <p className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-strong"><Lock className="h-3.5 w-3.5" aria-hidden /> Secure personal finance manager</p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">Know where your money goes. Keep more of it.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">Finora tracks income, expenses, budgets and savings goals in one calm dashboard. Built for students, professionals, freelancers and small business owners.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/register" className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary/90">Create free account <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            <Link to="/login" className="inline-flex h-12 items-center rounded-xl border border-border bg-card px-6 text-base font-medium hover:bg-muted">Log in</Link>
          </div>
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <h2 id="features" className="mb-8 text-center text-2xl font-bold tracking-tight">Everything you need, nothing you do not</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-6 shadow-card">
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary-strong"><Icon className="h-5 w-5" aria-hidden /></span>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-sidebar py-16 text-center text-white">
          <div className="mx-auto max-w-2xl px-4">
            <h2 className="text-2xl font-bold">Ready to take control?</h2>
            <p className="mt-2 text-slate-300">It takes a minute to add your first transaction.</p>
            <Link to="/register" className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">Get started</Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
