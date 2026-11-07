import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Bell,
  Building2,
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  Menu,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import { useFacilityScope } from "./facility-scope";
import { Wordmark } from "./Wordmark";

type NavTo =
  | "/"
  | "/vehicles"
  | "/movements"
  | "/maintenance"
  | "/facilities"
  | "/users"
  | "/reports"
  | "/audit"
  | "/settings";

const NAV: { group: string; items: { to: NavTo; label: string; icon: typeof Truck }[] }[] = [
  {
    group: "Operations",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard },
      { to: "/vehicles", label: "Vehicles", icon: Truck },
      { to: "/movements", label: "Movements", icon: ArrowLeftRight },
      { to: "/maintenance", label: "Maintenance", icon: Wrench },
      { to: "/facilities", label: "Facilities", icon: Building2 },
    ],
  },
  {
    group: "Administration",
    items: [
      { to: "/users", label: "Users & Roles", icon: Users },
      { to: "/reports", label: "Reports", icon: FileBarChart },
      { to: "/audit", label: "Audit Log", icon: ClipboardList },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function NavList({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
      {NAV.map((g) => (
        <div key={g.group}>
          <p
            className={cn(
              "type-eyebrow mb-2 px-3 text-sidebar-muted",
              compact && "md:sr-only lg:not-sr-only",
            )}
          >
            {g.group}
          </p>
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={onNavigate}
                  activeOptions={{ exact: to === "/" }}
                  title={label}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    compact && "md:justify-center lg:justify-start",
                  )}
                  activeProps={{
                    className:
                      "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--color-sidebar-primary)]",
                  }}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className={cn(compact && "md:sr-only lg:not-sr-only")}>{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter({ compact = false }: { compact?: boolean }) {
  const linkCls = cn(
    "flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    compact && "md:justify-center lg:justify-start",
  );
  return (
    <div className="space-y-0.5 border-t border-sidebar-border px-3 py-3">
      <Link to="/field" className={linkCls} title="Field app (phone)">
        <Smartphone className="size-4 shrink-0" />
        <span className={cn(compact && "md:sr-only lg:not-sr-only")}>Field app (phone)</span>
      </Link>
      <Link to="/design-system" className={linkCls} title="Design system">
        <Palette className="size-4 shrink-0" />
        <span className={cn(compact && "md:sr-only lg:not-sr-only")}>Design system</span>
      </Link>
      <p className={cn("px-3 pt-2 text-[0.6875rem] text-sidebar-muted", compact && "md:hidden lg:block")}>
        Milestone 1 · design preview
      </p>
    </div>
  );
}

function FacilitySelect() {
  const { scope, setScope, facilities } = useFacilityScope();
  return (
    <Select value={scope} onValueChange={setScope}>
      <SelectTrigger className="h-9 w-[200px] gap-2" aria-label="Facility scope">
        <Building2 className="size-4 shrink-0 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All assigned facilities</SelectItem>
        <SelectSeparator />
        {facilities.map((f) => (
          <SelectItem key={f.id} value={f.id}>
            {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className="relative hidden w-full max-w-xs md:block"
      onSubmit={(e) => {
        e.preventDefault();
        void navigate({ to: "/vehicles", search: { q: q.trim() || undefined } });
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search registration or VIN"
        className="pl-9"
        aria-label="Search vehicles"
      />
    </form>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { scopeLabel } = useFacilityScope();

  return (
    <div className="min-h-screen md:pl-16 lg:pl-64">
      {/* Sidebar: icon rail on tablet, full on desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden flex-col bg-sidebar md:flex md:w-16 lg:w-64">
        <div className="flex h-16 items-center px-4 md:justify-center lg:justify-start lg:px-5">
          <Link to="/" aria-label="Fleetwize home">
            <span className="md:hidden lg:inline">
              <Wordmark inverted />
            </span>
            <span className="hidden md:inline lg:hidden">
              <Wordmark inverted className="[&>span:last-child]:hidden" />
            </span>
          </Link>
        </div>
        <NavList compact />
        <SidebarFooter compact />
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col border-sidebar-border bg-sidebar p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <div className="flex h-16 items-center px-5">
              <Wordmark inverted />
            </div>
            <NavList onNavigate={() => setOpen(false)} />
            <SidebarFooter />
          </SheetContent>
        </Sheet>

        <div className="hidden min-w-0 items-center gap-2 text-xs text-muted-foreground xl:flex">
          <ShieldCheck className="size-4 text-success" />
          <span className="truncate">
            Scope: <span className="font-medium text-foreground">{scopeLabel}</span>
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <FacilitySelect />
          <GlobalSearch />
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell />
          </Button>
          <Avatar className="size-9">
            <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
              AB
            </AvatarFallback>
          </Avatar>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
