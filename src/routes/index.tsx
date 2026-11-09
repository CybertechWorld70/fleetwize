import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowRight,
  Building2,
  ClipboardList,
  CloudOff,
  FileCheck2,
  Handshake,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
  Truck,
  UserPlus,
  Users,
  Wrench,
} from "lucide-react";
import { useEffect, useState } from "react";

import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Wordmark } from "@/components/fleet/Wordmark";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MOVEMENT_TYPE, OPERATIONAL_STATUS } from "@/lib/domain";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fleetwize — The operating system for fleet operations" },
      {
        name: "description",
        content:
          "One trusted record for every vehicle: custody handovers, ownership transfers, maintenance and a tamper-proof audit trail across all your facilities.",
      },
      { property: "og:title", content: "Fleetwize — The operating system for fleet operations" },
      {
        property: "og:description",
        content: "Track custody, ownership, movements and maintenance across every facility — with an audit trail you can trust.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

function PrimaryCta({ signedIn, size = "lg" }: { signedIn: boolean; size?: "lg" | "default" }) {
  return signedIn ? (
    <Button asChild size={size} className="bg-brand-teal text-brand hover:bg-brand-teal/90">
      <Link to="/overview">
        Open workspace <ArrowRight />
      </Link>
    </Button>
  ) : (
    <Button asChild size={size} className="bg-brand-teal text-brand hover:bg-brand-teal/90">
      <Link to="/auth">
        Sign in <ArrowRight />
      </Link>
    </Button>
  );
}

function HomePage() {
  const signedIn = useSignedIn();
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ---------- Hero ---------- */}
      <section className="bg-hero relative overflow-hidden text-brand-foreground">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="Fleetwize home">
            <Wordmark inverted />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-sidebar-muted md:flex" aria-label="Homepage">
            <a href="#features" className="hover:text-brand-foreground">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-brand-foreground">
              How it works
            </a>
            <a href="#roles" className="hover:text-brand-foreground">
              Roles
            </a>
            <a href="#security" className="hover:text-brand-foreground">
              Security
            </a>
          </nav>
          <PrimaryCta signedIn={signedIn} size="default" />
        </header>

        <div className="relative mx-auto max-w-6xl px-5 pb-0 pt-16 text-center sm:px-8 sm:pt-24">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-sidebar-border bg-sidebar-accent/60 px-3.5 py-1.5 text-xs font-medium text-sidebar-muted">
            <span className="size-1.5 rounded-full bg-brand-teal" aria-hidden />
            Built for multi-facility fleet operations
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Every vehicle. Every handover.{" "}
            <span className="text-brand-teal">One record you can trust.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-sidebar-muted sm:text-lg">
            Fleetwize keeps vehicle records, temporary custody, permanent ownership transfers, maintenance and audit
            history in one place — scoped to the facilities each person is responsible for.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta signedIn={signedIn} />
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-sidebar-border bg-transparent text-brand-foreground hover:bg-sidebar-accent hover:text-brand-foreground"
            >
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-sidebar-muted">
            <li className="flex items-center gap-1.5">
              <Building2 className="size-3.5 text-brand-teal" /> Facility-scoped access
            </li>
            <li className="flex items-center gap-1.5">
              <ClipboardList className="size-3.5 text-brand-teal" /> Append-only audit trail
            </li>
            <li className="flex items-center gap-1.5">
              <CloudOff className="size-3.5 text-brand-teal" /> Field app that works offline
            </li>
          </ul>

          <ProductPreview />
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
        <SectionIntro
          eyebrow="What Fleetwize does"
          title="Built around how vehicles actually move"
          body="Every action is a recorded event with who, what, where and when — never an overwritten field."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="surface-card p-6 transition-shadow hover:shadow-raised">
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- Custody vs ownership ---------- */}
      <section className="bg-card">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2">
          <div>
            <p className="type-eyebrow text-primary">Why it matters</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Custody is not ownership.</h2>
            <p className="mt-4 text-muted-foreground">
              Lending a vehicle to a driver for the week and selling it to another company are different events with
              different consequences. Fleetwize keeps them as separate workflows, with separate permissions and separate
              history — so the legal owner never changes by accident.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <CompareCard
              icon={Handshake}
              tone="info"
              label={MOVEMENT_TYPE.temporary_handover.label}
              lines={["Changes the current custodian", "Legal owner stays the same", "Closed by a return"]}
            />
            <CompareCard
              icon={FileCheck2}
              tone="brand"
              label={MOVEMENT_TYPE.ownership_transfer.label}
              lines={["Changes the legal owner", "Needs a Vehicle Manager", "Recorded with a reason"]}
            />
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
        <SectionIntro eyebrow="How it works" title="From first facility to full audit trail" />
        <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="surface-card relative p-6">
              <span className="type-metric text-3xl text-brand-teal">{String(i + 1).padStart(2, "0")}</span>
              <Icon className="absolute right-6 top-6 size-5 text-muted-foreground" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Roles ---------- */}
      <section id="roles" className="scroll-mt-8 bg-card">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <SectionIntro
            eyebrow="Roles"
            title="The right access at each facility"
            body="A person can be an Analyst at one depot and a Manager at another. Nobody can grant access they don't hold — or change their own."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map(({ icon: Icon, title, body }) => (
              <article key={title} className="rounded-xl border bg-background p-6">
                <Icon className="size-5 text-primary" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Security ---------- */}
      <section id="security" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <SectionIntro
            align="left"
            eyebrow="Security"
            title="Rules enforced on the server, not just hidden in the screen"
            body="Permissions are re-checked for every action. History is append-only: corrections are new reversal events that point to the original."
          />
          <ul className="grid gap-3 sm:grid-cols-2">
            {SECURITY.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm">
                <Icon className="mt-0.5 size-4 shrink-0 text-success" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-5 pb-20 sm:px-8">
        <div className="bg-hero relative mx-auto max-w-6xl overflow-hidden rounded-2xl px-6 py-14 text-center text-brand-foreground sm:px-12">
          <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight">Already part of a Fleetwize team?</h2>
            <p className="mx-auto mt-3 max-w-xl text-sidebar-muted">
              Fleetwize is invite-only. Sign in with your work email or Google account — or ask your Vehicle Manager or
              System Admin to invite you.
            </p>
            <div className="mt-8 flex justify-center">
              <PrimaryCta signedIn={signedIn} />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <Wordmark />
          <p>Track · Manage · Optimise</p>
          <p>© {new Date().getFullYear()} Fleetwize</p>
        </div>
      </footer>
    </div>
  );
}

function SectionIntro({
  eyebrow,
  title,
  body,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  body?: string;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
      <p className="type-eyebrow text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {body && <p className="mt-4 text-muted-foreground">{body}</p>}
    </div>
  );
}

function CompareCard({
  icon: Icon,
  label,
  lines,
  tone,
}: {
  icon: typeof Handshake;
  label: string;
  lines: string[];
  tone: "info" | "brand";
}) {
  return (
    <div className="rounded-xl border bg-background p-5">
      <div className="flex items-center gap-2">
        <Icon className="size-5 text-primary" />
        <StatusBadge label={label} tone={tone} />
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {lines.map((l) => (
          <li key={l} className="flex items-start gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-teal" aria-hidden />
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Illustrative product preview (no real data, no invented metrics). */
function ProductPreview() {
  const rows = [
    { reg: "LND-482-KA", model: "Toyota Hilux", facility: "Lagos Central", status: "in_facility" as const, custodian: "—" },
    { reg: "KJA-219-XB", model: "Toyota Hiace", facility: "Lagos Central", status: "in_custody" as const, custodian: "Samuel Ade" },
    { reg: "ABC-904-FC", model: "Hyundai H-1", facility: "Abuja Depot", status: "in_facility" as const, custodian: "—" },
    { reg: "PHC-112-RV", model: "Toyota Corolla", facility: "Port Harcourt Yard", status: "in_custody" as const, custodian: "Fatima Yusuf" },
  ];
  return (
    <div className="relative mx-auto mt-16 max-w-5xl translate-y-8 sm:mt-20">
      <div className="overflow-hidden rounded-t-xl border border-sidebar-border bg-card text-left text-card-foreground shadow-raised">
        <div className="flex items-center gap-2 border-b bg-muted px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-danger/70" aria-hidden />
          <span className="size-2.5 rounded-full bg-warning/70" aria-hidden />
          <span className="size-2.5 rounded-full bg-success/70" aria-hidden />
          <span className="mx-auto flex items-center gap-1.5 rounded-md bg-card px-3 py-1 text-[0.6875rem] text-muted-foreground">
            <Lock className="size-3" /> Fleetwize · Vehicles
          </span>
        </div>
        <div className="flex">
          <div className="hidden w-44 shrink-0 space-y-1 bg-sidebar p-3 sm:block" aria-hidden>
            {["Overview", "Vehicles", "Movements", "Maintenance", "Facilities"].map((l) => (
              <div
                key={l}
                className={
                  l === "Vehicles"
                    ? "rounded-md bg-sidebar-accent px-3 py-1.5 text-xs font-medium text-sidebar-accent-foreground"
                    : "px-3 py-1.5 text-xs text-sidebar-muted"
                }
              >
                {l}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">Vehicle register</p>
              <span className="text-[0.6875rem] text-muted-foreground">Illustrative preview</span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead className="text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 text-left font-medium">Registration</th>
                    <th className="py-2 text-left font-medium">Vehicle</th>
                    <th className="py-2 text-left font-medium">Facility</th>
                    <th className="py-2 text-left font-medium">Status</th>
                    <th className="py-2 text-left font-medium">Custodian</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.reg} className="border-b last:border-0">
                      <td className="tabular py-2.5 font-medium">{r.reg}</td>
                      <td className="py-2.5">{r.model}</td>
                      <td className="py-2.5 text-muted-foreground">{r.facility}</td>
                      <td className="py-2.5">
                        <StatusBadge {...OPERATIONAL_STATUS[r.status]} />
                      </td>
                      <td className="py-2.5 text-muted-foreground">{r.custodian}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Truck, title: "Vehicle register", body: "Registration and VIN checked for duplicates before a record is created. Legal owner and current custodian kept apart." },
  { icon: ArrowDownToLine, title: "Check-in and returns", body: "Record arrivals at a facility. A vehicle can't be checked in twice or checked out from where it isn't." },
  { icon: Handshake, title: "Temporary handovers", body: "Hand a vehicle to a custodian with reason, odometer and condition — without touching ownership." },
  { icon: Wrench, title: "Maintenance lifecycle", body: "Reported → Scheduled → In progress → Completed → Closed. Critical issues block a vehicle from going out." },
  { icon: Smartphone, title: "Field app, offline-ready", body: "Analysts work from their phone. Drafts saved offline are never shown as done until the server confirms them." },
  { icon: ClipboardList, title: "Audit log", body: "Who did what, where and when — append-only, filterable and visible to the people who need it." },
];

const STEPS = [
  { icon: Building2, title: "Set up facilities", body: "Add your depots, yards and offices. Every record belongs to a facility." },
  { icon: UserPlus, title: "Invite your team", body: "Invite people by email and give each a role per facility." },
  { icon: ArrowDownToLine, title: "Record movements", body: "Check-ins, handovers, returns and transfers — from the web or the field app." },
  { icon: ClipboardList, title: "Review and report", body: "See what's where, what needs maintenance and the full history behind it." },
];

const ROLES = [
  { icon: Smartphone, title: "Vehicle Analyst", body: "Finds vehicles and records check-ins, returns and handovers in the field." },
  { icon: Truck, title: "Vehicle Admin", body: "Keeps vehicle records accurate and reviews reports and audit history." },
  { icon: Users, title: "Vehicle Manager", body: "Runs a facility, invites people and authorises ownership transfers." },
  { icon: ShieldCheck, title: "System Admin", body: "Oversees every facility and controls who holds privileged access." },
];

const SECURITY = [
  { icon: KeyRound, text: "Invite-only accounts with email or Google sign-in" },
  { icon: Building2, text: "Every list, search and export scoped to assigned facilities" },
  { icon: Lock, text: "Deactivated accounts are signed out and blocked immediately" },
  { icon: ClipboardList, text: "Movements and audit events can never be edited or deleted" },
];
