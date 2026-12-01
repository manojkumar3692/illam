"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  ArrowLeftRight,
  LayoutDashboard,
  Wallet,
  ClipboardCheck,
  Layers,
  Package,
  Users,
  Camera,
  FileText,
  Settings,
  Plus,
  Search,
  ChevronDown,
  Check,
  Clock,
  Download,
  X,
  Menu,
  ArrowLeft,
  ChevronRight,
  HardHat,
  MoreHorizontal,
  Smartphone,
  House,
  Leaf,
  LogOut,
  ExternalLink,
  Trash2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Video,
  AlertCircle,
} from "lucide-react";
import {
  day,
  accountBalances,
  demoProject,
  emptyProject,
  finances,
  money,
  safeUrl,
  settlePayment,
  validateRow,
  type Project,
  type Row,
  type Section,
} from "@/lib/model";
import { fields, labels, type Field } from "@/lib/fields";
import { authClient } from "@/lib/auth/client";
import HomeOnboarding from "@/components/home-onboarding";
import AppInstall from "@/components/app-install";
import FundAccounts from "@/components/fund-accounts";
import {
  normalizeFunds,
  fundNames,
  fundName,
  reassignFundAccount,
} from "@/lib/fund-accounts";
import QuickMoneyForm from "@/components/quick-money-form";
import MaterialWorkspace from "@/components/material-workspace";
import { materialStock, materialAlerts, materialStatus } from "@/lib/materials";
import TeamWorkspace from "@/components/team-workspace";
import ProjectMessages from "@/components/project-messages";
import FinancialHistory from "@/components/financial-history";
import OwnerAttendance from "@/components/owner-attendance";
import BuildView from "@/components/build-view";
import StageSelect from "@/components/stage-select";
import {
  linkedSections,
  stageName,
  stageSummary,
  stageLinkCount,
  removeStage,
  starterStageNames,
} from "@/lib/stages";
import ImportExpenses from "@/components/import-expenses";
import QuickSiteForm from "@/components/quick-site-form";
type View = "overview" | Section | "settings" | "more" | "messages";
type CloudProject = {
  id: string;
  name: string;
  data: Project;
  revision: number;
  role: string;
};
const icons = {
  overview: LayoutDashboard,
  transactions: Wallet,
  payments: ClipboardCheck,
  stages: Layers,
  materials: Package,
  people: Users,
  updates: Camera,
  decisions: Check,
  documents: FileText,
  cameras: Video,
  settings: Settings,
  more: MoreHorizontal,
  messages: FileText,
};
function dateLabel(value: string) {
  if (!value) return "No date";
  if (value === day()) return "Today";
  const d = new Date(value + "T12:00:00");
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
      }).format(d);
}
const STORAGE = "illam-demo-v1";
async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error || "Request failed. Please try again.");
  return data;
}
function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
function Empty({ title, onAdd }: { title: string; onAdd?: () => void }) {
  return (
    <div className="empty">
      <Plus size={28} />
      <h3>Nothing here yet</h3>
      <p>{title}</p>
      {onAdd && (
        <button className="button primary" onClick={onAdd}>
          <Plus size={16} /> Add your first entry
        </button>
      )}
    </div>
  );
}
export default function Illam() {
  const [project, setProject] = useState<Project>(emptyProject());
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"demo" | "cloud">("demo");
  const [view, setView] = useState<View>("overview");
  const [stageFilter, setStageFilter] = useState("all");
  const [fundFilter, setFundFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [fundRow, setFundRow] = useState<Row | null>(null);
  const [payRow, setPayRow] = useState<Row | null>(null);
  const [reviewRow, setReviewRow] = useState<Row | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);
  const [online, setOnline] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [modal, setModal] = useState<{
    section: Section;
    row?: Row;
    defaults?: Partial<Row>;
  } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [signup, setSignup] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState("");
  const [resetStep, setResetStep] = useState<"none" | "email" | "code">("none");
  const [resetEmail, setResetEmail] = useState("");
  const [user, setUser] = useState<{ email: string; id: string } | null>(null);
  const [configured, setConfigured] = useState(false);
  const [projects, setProjects] = useState<CloudProject[]>([]);
  const [chooseProject, setChooseProject] = useState(false);
  const [setupHome, setSetupHome] = useState(false);
  const [active, setActive] = useState<CloudProject | null>(null);
  const [members, setMembers] = useState<Row[]>([]);
  const [removalReason, setRemovalReason] = useState("");
  const [deleteRow, setDeleteRow] = useState<{
    section: Section;
    row: Row;
  } | null>(null);
  const fmt = (v: number) => money(v, project.currency);
  const f = finances(project);
  const editable = mode === "demo" || (!!active && active.role === "owner");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE);
      setProject(normalizeFunds(saved ? JSON.parse(saved) : demoProject()));
    } catch {
      setProject(normalizeFunds(demoProject()));
      setError("Could not read the saved demo. Showing sample data.");
    }
    const auth = new URLSearchParams(window.location.search).get("auth");
    if (auth) {
      setSignup(auth === "signup");
      setAuthOpen(true);
    }
    api("session")
      .then(async (r) => {
        setConfigured(r.configured);
        if (r.user) {
          setUser(r.user);
          setAuthOpen(false);
          await loadCloud();
        } else if (
          !auth &&
          new URLSearchParams(window.location.search).get("demo") !== "1"
        ) {
          window.location.replace("/");
          return;
        }
        setReady(true);
      })
      .catch((e) => {
        setError(e.message);
        setReady(true);
      });
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setAuthOpen(false);
        setDeleteRow(null);
        setQuickAdd(false);
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  useEffect(() => {
    const views: View[] = [
      "overview",
      "transactions",
      "payments",
      "stages",
      "materials",
      "people",
      "updates",
      "decisions",
      "documents",
      "cameras",
      "settings",
      "more",
      "messages",
    ];
    const onHash = () => {
      const next = location.hash.slice(1) as View;
      if (views.includes(next)) {
        setView(next);
        setSearch("");
      } else setView("overview");
    };
    const connection = () => setOnline(navigator.onLine);
    onHash();
    connection();
    window.addEventListener("hashchange", onHash);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);
  async function loadCloud(id?: string) {
    const result = await api("projects");
    setProjects(result.projects);
    setChooseProject(!id && result.projects.length > 1);
    const current =
      result.projects.find((p: CloudProject) => p.id === id) ||
      result.projects[0];
    setMode("cloud");
    setActive(current || null);
    setFundFilter("all");
    setProject(
      current?.role === "owner"
        ? normalizeFunds(current.data)
        : current?.data || emptyProject(),
    );
    if (current?.role === "owner") {
      const m = await api("members?projectId=" + current.id);
      setMembers(m.members);
    } else setMembers([]);
  }
  async function save(next: Project, removalReason = "") {
    if (!editable) throw new Error("This project is read-only.");
    if (mode === "cloud" && !navigator.onLine)
      throw new Error(
        "You are offline. Keep this form open and reconnect to save.",
      );
    if (mode === "demo") {
      localStorage.setItem(STORAGE, JSON.stringify(next));
    } else {
      if (!active) throw new Error("Create your home project first.");
      const r = await api("projects", "PUT", {
        id: active.id,
        revision: active.revision,
        data: next,
        removalReason,
      });
      next = r.data || next;
      setActive({ ...active, revision: r.revision, data: next });
    }
    setProject(next);
    setNotice(mode === "demo" ? "Saved on this browser" : "Saved to your home");
  }
  async function run(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  function navigate(next: View) {
    setView(next);
    setStageFilter("all");
    setSearch("");
    window.location.hash = next;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function add(section: Section, defaults?: Partial<Row>) {
    if (section === "materials" && mode === "cloud") {
      setQuickAdd(false);
      navigate("materials");
      return;
    }
    setError("");
    setQuickAdd(false);
    setModal({
      section,
      defaults: {
        ...(section !== "stages" && stageFilter !== "all"
          ? { stageId: stageFilter }
          : {}),
        ...defaults,
      },
    });
  }
  async function rowSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    await run(async () => {
      if (!modal) return;
      const values = new FormData(form);
      const row: Row = {
        ...modal.row,
        id: modal.row?.id || crypto.randomUUID(),
      };
      fields[modal.section].forEach((field) => {
        row[field.key] =
          field.type === "number"
            ? Number(values.get(field.key) || 0)
            : String(values.get(field.key) || "").trim();
      });
      if (modal.section === "updates")
        row.shared = values.get("shared") === "yes" ? "yes" : "no";
      if (modal.section === "payments")
        row.requestType = String(values.get("requestType") || "Payment");
      if (modal.section !== "stages")
        row.stageId = String(values.get("stageId") || "");
      if (
        !modal.row &&
        (modal.section === "payments" || modal.section === "decisions")
      )
        row.status = "Pending";
      validateRow(modal.section, row);
      const file = values.get("file");
      if (file instanceof File && file.size) {
        if (mode !== "cloud" || !active)
          throw new Error(
            "Sign in to a real project to upload private files. Demo entries can use HTTPS links.",
          );
        if (file.size > 3 * 1024 * 1024)
          throw new Error("Please choose a file smaller than 3 MB.");
        const data = new FormData();
        data.set("file", file);
        data.set("projectId", active.id);
        const response = await fetch("/api/files", {
          method: "POST",
          body: data,
        });
        const out = await response.json();
        if (!response.ok) throw new Error(out.error);
        row.fileId = out.id;
        row.fileName = file.name;
      }
      if (modal.section === "documents" && !row.url && !row.fileId)
        throw new Error("Add a document link or upload a file.");
      const rows = modal.row
        ? project[modal.section].map((r) => (r.id === row.id ? row : r))
        : modal.section === "stages"
          ? [...project.stages, row]
          : [row, ...project[modal.section]];
      await save({ ...project, [modal.section]: rows });
      setModal(null);
    });
  }
  function status(section: Section, row: Row, value: string) {
    run(async () => {
      await save({
        ...project,
        [section]: project[section].map((r) =>
          r.id === row.id ? { ...r, status: value } : r,
        ),
      });
    });
  }
  function download(format: "json" | "csv") {
    let content = JSON.stringify(project, null, 2),
      type = "application/json";
    if (format === "csv") {
      const cols = [
        "date",
        "kind",
        "party",
        "category",
        "amount",
        "from",
        "to",
        "note",
      ];
      const escape = (v: unknown) => {
        let s = String(v ?? "");
        if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replaceAll('"', '""') + '"';
      };
      content = [
        cols.join(","),
        ...project.transactions.map((r) =>
          cols.map((c) => escape(r[c])).join(","),
        ),
      ].join("\r\n");
      type = "text/csv";
    }
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "illam-" + day() + "." + format;
    link.click();
    URL.revokeObjectURL(url);
  }
  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run(async () => {
      if (!configured)
        throw new Error(
          "Database connection is not configured on this deployment yet.",
        );
      const credentials = {
        email: String(form.get("email")),
        password: String(form.get("password")),
      };
      const result = signup
        ? await authClient.signUp.email({
            ...credentials,
            name: String(form.get("name")),
          })
        : await authClient.signIn.email(credentials);
      if (result.error) {
        if (result.error.code === "EMAIL_NOT_VERIFIED") {
          setVerifyEmail(credentials.email);
          setNotice("Enter the verification code sent to your email.");
          return;
        }
        throw new Error(result.error.message || "Unable to sign in.");
      }
      const session = await api("session");
      if (!session.user) {
        setVerifyEmail(credentials.email);
        setNotice("Check your email for the verification code.");
        return;
      }
      setUser(session.user);
      await loadCloud();
      setAuthOpen(false);
    });
  }
  function newHome() {
    setSetupHome(true);
  }
  async function createHome(data: Project) {
    const r = await api("projects", "POST", { data });
    await loadCloud(r.id);
    setSetupHome(false);
    setChooseProject(false);
    navigate("overview");
    setNotice(
      "Your home is ready. Start with your stages, first expense or team.",
    );
  }
  const title =
    view === "overview"
      ? "Home"
      : view === "settings"
        ? "Project settings"
        : view === "more"
          ? "More"
          : view === "messages"
            ? "Messages"
            : labels[view];
  const pending =
    project.payments.filter((r) => r.status === "Pending").length +
    project.decisions.filter((r) => r.status === "Pending").length;
  const currentStage = project.stages.find(
    (r) => Number(r.progress) > 0 && Number(r.progress) < 100,
  );
  function recordActions(section: Section, row: Row) {
    return (
      editable && (
        <div className="row-actions">
          <button
            className="icon-button"
            aria-label={"Edit " + String(row.title || row.party)}
            onClick={() => setModal({ section, row })}
            disabled={
              busy ||
              (section === "payments" && row.status === "Paid") ||
              !!row.paymentId ||
              !!row.submittedBy
            }
          >
            <Pencil size={15} />
          </button>
          <button
            className="icon-button danger"
            aria-label={"Delete " + String(row.title || row.party)}
            onClick={() => {
              setRemovalReason("");
              setDeleteRow({ section, row });
            }}
            disabled={
              busy ||
              (section !== "payments" &&
                section !== "transactions" &&
                !!row.submittedBy)
            }
          >
            <Trash2 size={15} />
          </button>
        </div>
      )
    );
  }
  function linkFor(row: Row) {
    const href = row.fileId
      ? "/api/files/" + row.fileId
      : row.url
        ? safeUrl(String(row.url))
        : null;
    return href ? (
      <a
        className="text-link"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open {row.fileId ? "file" : "link"} <ExternalLink size={14} />
      </a>
    ) : null;
  }
  function accessPanel() {
    return (
      <section className="panel settings-panel">
        <h2>Project access</h2>
        <p>
          Ask your architect or contractor to sign up at illam-nine.vercel.app
          with their own email and password, then verify their email. Add that
          same email below. When they log in, they can choose from the homes
          they have access to.
        </p>
        <p>
          People listed in your contacts do not automatically receive access.
          Everyone needs their own verified ILLAM account. Only the owner can
          see reserves, fund balances and incoming money. Architects can see
          project spending and stages. Contractors and architects see only their
          own payment requests; family and friends see shared progress. One
          email can belong to several homes, with a separate role in each.
          Submit the same email again to change their role for this home.
        </p>
        {mode === "demo" ? (
          <p>
            Sign in to grant contractor, architect, family or friend access.
          </p>
        ) : (
          <>
            {members.map((m) => (
              <div className="member-row" key={m.id}>
                <span>
                  {m.email}
                  <small>{m.role}</small>
                </span>
                {active?.role === "owner" && (
                  <button
                    className="icon-button"
                    aria-label={"Remove access for " + m.email}
                    onClick={() =>
                      run(async () => {
                        await api("members", "DELETE", {
                          projectId: active.id,
                          userId: m.id,
                        });
                        await loadCloud(active.id);
                      })
                    }
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            {active?.role === "owner" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  run(async () => {
                    await api("members", "POST", {
                      projectId: active.id,
                      email: String(data.get("email")),
                      role: String(data.get("role")),
                    });
                    await loadCloud(active.id);
                    setNotice("Project access updated.");
                  });
                }}
              >
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="Their verified account email"
                  />
                </label>
                <label>
                  Access
                  <select name="role">
                    <option value="contractor">
                      Contractor — own requests, attendance & notes
                    </option>
                    <option value="architect">
                      Architect — own requests, attendance & notes
                    </option>
                    <option value="family">
                      Family — shared progress only
                    </option>
                    <option value="friend">
                      Friend — shared progress only
                    </option>
                  </select>
                </label>
                <button disabled={busy} className="button">
                  Grant access
                </button>
              </form>
            )}
          </>
        )}
      </section>
    );
  }
  function paymentCard(row: Row) {
    return (
      <div className="payment-row" key={row.id}>
        <div className="mini-icon">
          <ArrowUpRight size={19} />
        </div>
        <div className="grow">
          <strong>{row.title}</strong>
          <small>
            {row.party} · Due {row.due}
          </small>
        </div>
        <div className="align-right">
          <strong>{fmt(Number(row.amount))}</strong>
          <Badge
            tone={
              row.status === "Approved"
                ? "green"
                : row.status === "Paid"
                  ? "neutral"
                  : "amber"
            }
          >
            {row.status}
          </Badge>
        </div>
      </div>
    );
  }
  function sectionContent(section: Section) {
    if (section === "materials" && mode === "cloud" && active)
      return (
        <MaterialWorkspace
          project={project}
          projectId={active.id}
          revision={active.revision}
          role={active.role}
          onRefresh={() => loadCloud(active.id)}
        />
      );

    const rows = project[section].filter(
      (r) =>
        (section === "stages" ||
          stageFilter === "all" ||
          (r.stageId || "") === stageFilter) &&
        (section !== "transactions" ||
          fundFilter === "all" ||
          r.from === fundFilter ||
          r.to === fundFilter) &&
        Object.values(r).some((v) =>
          String(v).toLowerCase().includes(search.toLowerCase()),
        ),
    );
    if (!rows.length)
      return (
        <Empty
          title={
            search
              ? "No entries match your search."
              : "Add your first " + labels[section].toLowerCase() + " entry."
          }
          onAdd={editable && !search ? () => add(section) : undefined}
        />
      );
    if (section === "transactions")
      return (
        <div className="ledger-list">
          {[...rows]
            .sort((a, b) => String(b.date).localeCompare(String(a.date)))
            .map((r) => (
              <details className="ledger-entry" key={r.id}>
                <summary>
                  <span
                    className={
                      "entry-icon " +
                      (r.kind === "Contribution" ? "incoming" : "")
                    }
                  >
                    {r.kind === "Contribution" ? (
                      <ArrowDownLeft size={20} />
                    ) : r.kind === "Transfer" ? (
                      <ArrowLeftRight size={20} />
                    ) : (
                      <ArrowUpRight size={20} />
                    )}
                  </span>
                  <span className="grow">
                    <strong>{r.party}</strong>
                    <small>
                      {r.category} · {dateLabel(String(r.date))}
                      <span className="stage-label">
                        {r.kind === "Contribution"
                          ? "Into " + r.to
                          : r.kind === "Transfer"
                            ? r.from + " → " + r.to
                            : "From " + r.from}
                      </span>
                      <span className="stage-label">
                        {stageName(project, r.stageId)}
                      </span>
                    </small>
                  </span>
                  <span
                    className={
                      "entry-amount " +
                      (r.kind === "Contribution" ? "positive" : "")
                    }
                  >
                    {r.kind === "Contribution"
                      ? "+"
                      : r.kind === "Expense"
                        ? "−"
                        : ""}
                    {fmt(Number(r.amount))}
                    <small>
                      {r.kind === "Contribution" ? "Money added" : r.kind}
                    </small>
                  </span>
                  <ChevronDown size={15} />
                </summary>
                <div className="entry-details">
                  <p>{r.note || "No note added"}</p>
                  {r.previousStageTitle && (
                    <small>
                      Previously assigned to {r.previousStageTitle} (stage
                      removed)
                    </small>
                  )}
                  <small>
                    {r.kind === "Contribution"
                      ? "To " + r.to
                      : r.kind === "Transfer"
                        ? r.from + " → " + r.to
                        : "Paid from " + r.from}
                  </small>
                  {editable && (
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => setFundRow(r)}
                    >
                      Change fund account
                    </button>
                  )}
                  {recordActions(section, r)}
                </div>
              </details>
            ))}
        </div>
      );
    if (section === "stages")
      return (
        <div className="stage-list">
          {rows.map((r, i) => (
            <article className="stage-item" key={r.id}>
              <span
                className={
                  "stage-number " + (Number(r.progress) === 100 ? "done" : "")
                }
              >
                {Number(r.progress) === 100 ? (
                  <Check size={18} />
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>
              <div className="grow">
                <div className="spread">
                  <h3>{r.title}</h3>
                  <Badge
                    tone={Number(r.progress) === 100 ? "green" : "neutral"}
                  >
                    {r.progress}% complete
                  </Badge>
                </div>
                <p>
                  {r.owner || "No responsible person yet"}
                  {r.due ? ` · Target ${r.due}` : ""}
                </p>
                <div className="progress">
                  <span style={{ width: r.progress + "%" }} />
                </div>
                <small>{r.note}</small>
                <small>
                  Uncommitted estimate: {fmt(Number(r.remaining || 0))}
                </small>
                <div className="stage-totals">
                  <span>
                    Spent
                    <strong>{fmt(stageSummary(project, r.id).spent)}</strong>
                  </span>
                  <span>
                    Money in
                    <strong>{fmt(stageSummary(project, r.id).funds)}</strong>
                  </span>
                  <span>
                    Payments due
                    <strong>{fmt(stageSummary(project, r.id).due)}</strong>
                  </span>
                </div>
                {Number(r.budget) > 0 && (
                  <p className="stage-budget">
                    Budget {fmt(Number(r.budget))} ·{" "}
                    {stageSummary(project, r.id).spent > Number(r.budget)
                      ? `${fmt(stageSummary(project, r.id).spent - Number(r.budget))} over budget`
                      : `${fmt(Number(r.budget) - stageSummary(project, r.id).spent)} left before unpaid bills`}
                  </p>
                )}
                <button
                  className="text-link"
                  onClick={() => {
                    navigate("transactions");
                    setStageFilter(r.id);
                  }}
                >
                  View stage money <ArrowRight size={15} />
                </button>
                {editable && (
                  <div className="stage-controls">
                    <button
                      className="text-link"
                      onClick={() => add("transactions", { stageId: r.id })}
                    >
                      + Expense / money in
                    </button>
                    <button
                      className="text-link"
                      onClick={() => add("updates", { stageId: r.id })}
                    >
                      + Site update
                    </button>
                    <button
                      className="text-link"
                      disabled={
                        project.stages.findIndex(
                          (stage) => stage.id === r.id,
                        ) === 0 || busy
                      }
                      onClick={() =>
                        run(async () => {
                          const ordered = [...project.stages];
                          const index = ordered.findIndex(
                            (stage) => stage.id === r.id,
                          );
                          if (index > 0) {
                            [ordered[index - 1], ordered[index]] = [
                              ordered[index],
                              ordered[index - 1],
                            ];
                            await save({ ...project, stages: ordered });
                          }
                        })
                      }
                    >
                      Move earlier
                    </button>
                  </div>
                )}
              </div>
              {recordActions(section, r)}
            </article>
          ))}
        </div>
      );
    if (section === "materials")
      return (
        <div className="card-grid">
          {rows.map((r) => {
            const left = Number(r.received) - Number(r.used),
              low = left <= Number(r.reorder);
            return (
              <article className="item-card" key={r.id}>
                <div className="spread">
                  <Package className="muted" size={23} />
                  <Badge tone={low ? "amber" : "green"}>
                    {low ? "Running low" : "In stock"}
                  </Badge>
                </div>
                <h3>{r.title}</h3>
                <span className="stage-label">
                  {stageName(project, r.stageId)}
                </span>
                <p>{r.vendor}</p>
                <div className="stock-number">
                  {left.toLocaleString()} <small>{r.unit} available</small>
                </div>
                <div className="progress">
                  <span
                    style={{
                      width:
                        (Number(r.received)
                          ? Math.max(0, (left / Number(r.received)) * 100)
                          : 0) + "%",
                      background: low ? "#c1934f" : undefined,
                    }}
                  />
                </div>
                <div className="spread">
                  <small>
                    {r.received} received · {r.used} used
                  </small>
                  {recordActions(section, r)}
                </div>
              </article>
            );
          })}
        </div>
      );
    return (
      <div
        className={"card-grid " + (section === "updates" ? "diary-grid" : "")}
      >
        {rows.map((r) => (
          <article className="item-card" key={r.id}>
            <div className="spread">
              {section === "people" ? (
                <div className="avatar">
                  {String(r.title)
                    .split(" ")
                    .map((s) => s[0])
                    .slice(0, 2)
                    .join("")}
                </div>
              ) : section === "cameras" ? (
                <Video className="muted" />
              ) : section === "documents" ? (
                <FileText className="muted" />
              ) : (
                <Badge
                  tone={
                    r.status === "Approved"
                      ? "green"
                      : r.status === "Pending"
                        ? "amber"
                        : "neutral"
                  }
                >
                  {r.status || r.date || r.category}
                </Badge>
              )}
              {recordActions(section, r)}
            </div>
            <h3>{r.title}</h3>
            <span className="stage-label">{stageName(project, r.stageId)}</span>
            {r.party && <p>{r.party}</p>}
            {section === "payments" && (
              <>
                <Badge>{r.requestType || "Payment"}</Badge>
                {r.submittedBy && (
                  <small>
                    Submitted by {r.party} ·{" "}
                    {String(r.submittedAt || "").slice(0, 10)}
                  </small>
                )}
                {r.spentDate && <small>Paid personally on {r.spentDate}</small>}
                {r.reviewNote && <p>Review note: {r.reviewNote}</p>}
                {r.paidAt && (
                  <small>Marked paid {String(r.paidAt).slice(0, 10)}</small>
                )}
              </>
            )}
            {section === "updates" && (
              <>
                <p className="field-hint">
                  {r.shared === "yes"
                    ? "Shared with everyone in this home"
                    : "Private to owner and author"}
                </p>
                {editable && (
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await save({
                          ...project,
                          updates: project.updates.map((note) =>
                            note.id === r.id
                              ? {
                                  ...note,
                                  shared: note.shared === "yes" ? "no" : "yes",
                                }
                              : note,
                          ),
                        });
                      })
                    }
                  >
                    {r.shared === "yes"
                      ? "Make private"
                      : "Share note with everyone"}
                  </button>
                )}
              </>
            )}
            {r.amount !== undefined && (
              <div className="card-amount">{fmt(Number(r.amount))}</div>
            )}
            {r.due && (
              <small>
                Due {r.due}
                {r.owner ? " · " + r.owner : ""}
              </small>
            )}
            {r.note && <p className="note">{r.note}</p>}
            {section === "people" && (
              <>
                <Badge>{r.role}</Badge>
                <p>{r.company}</p>
                {r.phone && <p>{r.phone}</p>}
                {r.email && <p>{r.email}</p>}
              </>
            )}
            {section === "updates" && (
              <div className="diary-footer">
                <span>{r.author}</span>
                <span>
                  <Users size={14} /> {r.workers} on site
                </span>
              </div>
            )}
            {section === "documents" && (
              <p>
                {r.category} · Revision {r.version}
              </p>
            )}
            {linkFor(r)}
            {(section === "payments" || section === "decisions") &&
              editable && (
                <div className="card-buttons">
                  {r.status === "Pending" && (
                    <>
                      <button
                        disabled={busy}
                        className="button primary small"
                        onClick={() => status(section, r, "Approved")}
                      >
                        <Check size={15} /> Approve
                      </button>
                      <button
                        disabled={busy}
                        className="button small"
                        onClick={() =>
                          section === "payments"
                            ? setReviewRow(r)
                            : status(section, r, "Rejected")
                        }
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {section === "payments" && r.status === "Approved" && (
                    <button
                      disabled={busy}
                      className="button primary small"
                      onClick={() => setPayRow(r)}
                    >
                      Record as paid <ArrowRight size={15} />
                    </button>
                  )}
                  {section === "decisions" && r.status === "Approved" && (
                    <small>
                      Approved decision. Create a payment request separately if
                      needed.
                    </small>
                  )}
                </div>
              )}
          </article>
        ))}
      </div>
    );
  }
  if (!ready)
    return (
      <div className="loading">
        <House size={32} />
        <span>Opening your home…</span>
      </div>
    );
  const moneyViews: View[] = ["transactions", "payments"];
  const siteViews: View[] = ["updates", "stages", "materials"];
  const group = moneyViews.includes(view)
    ? "money"
    : siteViews.includes(view)
      ? "site"
      : view === "overview"
        ? "home"
        : "more";
  const lowStock = project.materials.filter(
    (r) =>
      !r.mergedInto && materialStock(project, r.id) <= Number(r.reorder || 0),
  );
  const materialPending = (project.materialRequests || []).filter(
    (r) => r.status === "Requested",
  ).length;
  const actionTitle: Record<Section, string> = {
    transactions: "Add expense",
    payments: "Request payment",
    stages: "Add stage",
    materials: "Add material",
    people: "Add person",
    updates: "Post update",
    decisions: "Add decision",
    documents: "Add document",
    cameras: "Add camera",
  };
  if (mode === "cloud" && user && (!active || setupHome))
    return (
      <HomeOnboarding
        email={user.email}
        onCreate={createHome}
        onRefresh={async () => {
          await loadCloud();
        }}
        onCancel={active ? () => setSetupHome(false) : undefined}
        onLogout={async () => {
          const result = await authClient.signOut();
          if (result.error) throw new Error(result.error.message);
          window.location.replace("/");
        }}
      />
    );
  if (mode === "cloud" && user && chooseProject)
    return (
      <div className="app-shell team-shell">
        <header className="app-header">
          <a href="/" className="wordmark">
            illam<span>•</span>
          </a>
        </header>
        <main className="content">
          <p className="eyebrow">{user.email}</p>
          <h1>Choose your project</h1>
          <p>
            One account for all your homes. Your access is set separately by
            each project owner.
          </p>
          {error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}
          <div className="card-grid">
            {projects.map((p) => (
              <button
                key={p.id}
                className="item-card"
                disabled={busy}
                onClick={() => run(() => loadCloud(p.id))}
              >
                <h2>{p.name}</h2>
                <p>{p.role} access</p>
                <span>Open project →</span>
              </button>
            ))}
          </div>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await authClient.signOut();
                if (result.error) throw new Error(result.error.message);
                window.location.replace("/");
              })
            }
          >
            Sign out
          </button>
        </main>
      </div>
    );
  if (mode === "cloud" && active && active.role !== "owner" && user)
    return (
      <TeamWorkspace
        key={active.id}
        project={project}
        active={active}
        userId={user.id}
        projects={projects}
        onRefresh={() => loadCloud(active.id)}
        onSwitch={loadCloud}
        onChooseProjects={() => setChooseProject(true)}
        onLogout={async () => {
          const result = await authClient.signOut();
          if (result.error) throw new Error(result.error.message);
          window.location.replace("/");
        }}
      />
    );
  return (
    <div className="app-shell">
      <header className="app-header">
        <a href="/" className="wordmark" aria-label="ILLAM homepage">
          illam<span>•</span>
        </a>
        <button
          className="home-switch"
          onClick={() =>
            mode === "cloud" && projects.length > 1
              ? setChooseProject(true)
              : navigate("settings")
          }
        >
          <span>{project.name}</span>
          <ChevronDown size={16} />
        </button>
        <button
          className="icon-button"
          aria-label="Refresh project"
          disabled={busy}
          onClick={() =>
            mode === "cloud"
              ? run(() => loadCloud(active?.id))
              : setNotice("Demo entries are saved on this phone.")
          }
        >
          <RefreshCw size={19} />
        </button>
      </header>
      <main id="main-content">
        <div className="content">
          {mode === "demo" && (
            <div className="demo-banner">
              <a href="/" className="demo-back-link">
                <ArrowLeft size={16} /> Back to homepage
              </a>
              <span>Trying a sample home</span>
              <button
                onClick={() =>
                  user ? run(() => loadCloud()) : setAuthOpen(true)
                }
              >
                Start your home <ArrowRight size={15} />
              </button>
            </div>
          )}
          {!online && (
            <div className="info-note" role="status">
              You’re offline.{" "}
              {mode === "cloud"
                ? "Reconnect before saving changes."
                : "Demo changes are saved on this device."}
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss error"
                onClick={() => setError("")}
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              {view === "overview" ? (
                <>
                  <p className="today-date">
                    {new Intl.DateTimeFormat("en-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      timeZone: "Asia/Kolkata",
                    }).format(new Date())}
                  </p>
                  <h1>Your site, today.</h1>
                </>
              ) : (
                <>
                  <button
                    className="back-link"
                    onClick={() =>
                      navigate(
                        group === "more" && view !== "more"
                          ? "more"
                          : "overview",
                      )
                    }
                  >
                    <ArrowLeft size={17} />{" "}
                    {group === "more" && view !== "more" ? "More" : "Home"}
                  </button>
                  <h1>
                    {group === "money"
                      ? "Money"
                      : group === "site"
                        ? "Site"
                        : title}
                  </h1>
                </>
              )}
            </div>
            {view === "overview" ? (
              <span className="site-tag">
                <span />
                {currentStage
                  ? "Building"
                  : project.stages.length
                    ? "My home"
                    : "Ground zero"}
              </span>
            ) : view !== "more" &&
              view !== "settings" &&
              view !== "messages" &&
              !(view === "materials" && mode === "cloud") &&
              editable ? (
              <button
                className="add-button"
                onClick={() => add(view as Section)}
                aria-label={actionTitle[view as Section]}
              >
                <Plus size={22} />
              </button>
            ) : null}
          </div>
          {group === "money" && (
            <div className="section-tabs" aria-label="Money sections">
              {(["transactions", "payments"] as Section[]).map((v) => (
                <button
                  key={v}
                  onClick={() => navigate(v)}
                  className={view === v ? "selected" : ""}
                  aria-current={view === v ? "page" : undefined}
                >
                  {v === "transactions" ? "All entries" : "Payments due"}
                  {v === "payments" &&
                    project.payments.some((r) => r.status === "Pending") && (
                      <span className="tab-dot" />
                    )}
                </button>
              ))}
            </div>
          )}
          {group === "site" && (
            <div className="section-tabs" aria-label="Site sections">
              {(["updates", "stages", "materials"] as Section[]).map((v) => (
                <button
                  key={v}
                  onClick={() => navigate(v)}
                  className={view === v ? "selected" : ""}
                  aria-current={view === v ? "page" : undefined}
                >
                  {v === "updates"
                    ? "Site diary"
                    : v === "stages"
                      ? "Stages"
                      : "Materials"}
                </button>
              ))}
            </div>
          )}
          {mode === "cloud" && !active ? (
            <section className="welcome">
              <HardHat size={40} />
              <h2>Welcome to ILLAM.</h2>
              <p>
                Joining as an architect, contractor, family member or friend?
                Ask the owner to add your verified email in People & access.
                Then refresh to see your project. You do not need to create a
                home to join one.
              </p>
              <button
                disabled={busy}
                className="button primary"
                onClick={newHome}
              >
                <Plus size={20} /> I’m the owner — create my home
              </button>
            </section>
          ) : (
            <>
              {view === "overview" && (
                <>
                  <BuildView stages={project.stages} />
                  <div className="home-setup-actions">
                    <button
                      className="button"
                      onClick={() => navigate("stages")}
                    >
                      {project.stages.length
                        ? "Manage construction stages"
                        : "1. Set up your construction stages"}
                    </button>
                    <button
                      className="button"
                      onClick={() => navigate("people")}
                    >
                      People & access
                    </button>
                    <button
                      className="button"
                      onClick={() => navigate("updates")}
                    >
                      Attendance & daily notes
                    </button>
                    <button
                      className="button"
                      onClick={() => navigate("materials")}
                    >
                      Materials ·{" "}
                      {materialAlerts(project).filter((a) => a.low).length} low
                      stock
                    </button>
                    <button
                      className="button"
                      onClick={() => navigate("messages")}
                    >
                      Messages
                    </button>
                  </div>
                  <section
                    className="balance-block"
                    aria-label="Construction funds"
                  >
                    <div className="balance-label">
                      Money available{" "}
                      <button
                        onClick={() => navigate("transactions")}
                        aria-label="View money details"
                      >
                        <ArrowUpRight size={20} />
                      </button>
                    </div>
                    <div
                      className={
                        "main-balance " + (f.available < 0 ? "negative" : "")
                      }
                    >
                      {fmt(f.available)}
                    </div>
                    <div className="balance-split">
                      <div>
                        <span>Spent so far</span>
                        <strong>{fmt(f.spent)}</strong>
                      </div>
                      <div>
                        <span>Total budget</span>
                        <strong>{fmt(project.budget)}</strong>
                      </div>
                    </div>
                  </section>
                  {editable && (
                    <div className="quick-actions">
                      <button
                        className="button primary"
                        onClick={() => add("transactions", { kind: "Expense" })}
                      >
                        <Plus size={20} /> Add expense
                      </button>
                      <button className="button" onClick={() => add("updates")}>
                        <Camera size={20} /> Site update
                      </button>
                    </div>
                  )}
                  <section className="funding-note">
                    <div className="funding-sign">
                      <Wallet size={21} />
                    </div>
                    <div className="grow">
                      <h2>
                        {f.topup
                          ? `Plan to add ${fmt(f.topup)}`
                          : "Funds cover the next 14 days"}
                      </h2>
                      <p>
                        {f.topup
                          ? "For payments coming up in the next 14 days."
                          : "Based on the payments recorded so far."}
                      </p>
                      <details>
                        <summary>How is this calculated?</summary>
                        <p>
                          {fmt(f.due)} due + {fmt(project.reserve)} reserve −{" "}
                          {fmt(f.available)} available. Includes pending and
                          overdue requests.
                        </p>
                      </details>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="View upcoming payments"
                      onClick={() => navigate("payments")}
                    >
                      <ChevronRight size={22} />
                    </button>
                  </section>
                  <section className="home-section">
                    <div className="section-heading">
                      <h2>
                        Needs your attention{" "}
                        <span>
                          {pending + lowStock.length + materialPending}
                        </span>
                      </h2>
                    </div>
                    <div className="action-list">
                      {project.payments
                        .filter((r) => r.status === "Pending")
                        .slice(0, 2)
                        .map((r) => (
                          <button
                            className="action-row"
                            key={r.id}
                            onClick={() => navigate("payments")}
                          >
                            <span className="action-symbol">
                              <ClipboardCheck size={21} />
                            </span>
                            <span className="grow">
                              <strong>{r.title}</strong>
                              <small>
                                {r.party} · {fmt(Number(r.amount))}
                              </small>
                            </span>
                            <span className="action-state">Review</span>
                            <ChevronRight size={17} />
                          </button>
                        ))}
                      {project.decisions
                        .filter((r) => r.status === "Pending")
                        .slice(0, 2)
                        .map((r) => (
                          <button
                            className="action-row"
                            key={r.id}
                            onClick={() => navigate("decisions")}
                          >
                            <span className="action-symbol">
                              <Check size={21} />
                            </span>
                            <span className="grow">
                              <strong>{r.title}</strong>
                              <small>
                                Decide by {dateLabel(String(r.due))}
                              </small>
                            </span>
                            <ChevronRight size={17} />
                          </button>
                        ))}
                      {materialPending > 0 && (
                        <button
                          className="action-row"
                          onClick={() => navigate("materials")}
                        >
                          {materialPending} material requests need approval →
                        </button>
                      )}
                      {lowStock.slice(0, 1).map((r) => (
                        <button
                          className="action-row"
                          key={r.id}
                          onClick={() => navigate("materials")}
                        >
                          <span className="action-symbol">
                            <Package size={21} />
                          </span>
                          <span className="grow">
                            <strong>{r.title}</strong>
                            <small>
                              {materialStock(project, r.id)} {r.unit} left ·
                              Running low
                            </small>
                          </span>
                          <ChevronRight size={17} />
                        </button>
                      ))}
                      {pending + lowStock.length === 0 && (
                        <p className="quiet-note">
                          <Check size={18} /> Nothing waiting for your review.
                        </p>
                      )}
                    </div>
                  </section>
                  <section className="home-section">
                    <div className="section-heading">
                      <h2>On site</h2>
                      <button
                        className="text-link"
                        onClick={() => navigate("updates")}
                      >
                        Open diary <ArrowRight size={16} />
                      </button>
                    </div>
                    {currentStage && (
                      <button
                        className="current-work"
                        onClick={() => navigate("stages")}
                      >
                        <span className="work-icon">
                          <HardHat size={24} />
                        </span>
                        <span className="grow">
                          <small>In progress</small>
                          <strong>{currentStage.title}</strong>
                          <div className="progress">
                            <span
                              style={{
                                width: Number(currentStage.progress) + "%",
                              }}
                            />
                          </div>
                        </span>
                        <strong>{currentStage.progress}%</strong>
                      </button>
                    )}
                    {project.updates[0] ? (
                      <article className="latest-note">
                        <div className="note-meta">
                          <span className="avatar">
                            {String(project.updates[0].author).slice(0, 1)}
                          </span>
                          <span>
                            <strong>{project.updates[0].author}</strong>
                            <small>
                              {dateLabel(String(project.updates[0].date))} ·{" "}
                              {project.updates[0].workers} people on site
                            </small>
                          </span>
                        </div>
                        <h3>{project.updates[0].title}</h3>
                        <p>{project.updates[0].note}</p>
                        {linkFor(project.updates[0])}
                      </article>
                    ) : (
                      <Empty
                        title="Add a photo or a few lines about today’s work."
                        onAdd={editable ? () => add("updates") : undefined}
                      />
                    )}
                  </section>
                </>
              )}
              {view === "more" && (
                <>
                  <p className="page-description">
                    Everything else for your build.
                  </p>
                  <div className="more-list">
                    {(
                      [
                        "people",
                        "messages",
                        "documents",
                        "decisions",
                        "cameras",
                        "settings",
                      ] as View[]
                    ).map((v) => {
                      const Icon = icons[v];
                      const notes: Record<string, string> = {
                        people: "Contractor, architect & your team",
                        messages: "Private conversations with your team",
                        documents: "Drawings, bills & agreements",
                        decisions: "Changes that need your approval",
                        cameras: "Open your site cameras",
                        settings: "Budget, home details & access",
                      };
                      return (
                        <button
                          className="more-row"
                          key={v}
                          onClick={() => navigate(v)}
                        >
                          <Icon size={23} />
                          <span className="grow">
                            <strong>
                              {v === "settings"
                                ? "Home settings"
                                : v === "messages"
                                  ? "Messages"
                                  : labels[v as Section]}
                            </strong>
                            <small>{notes[v]}</small>
                          </span>
                          <ChevronRight size={19} />
                        </button>
                      );
                    })}
                  </div>
                  <a className="more-row" href="/shop">
                    <Package size={23} />
                    <span className="grow">
                      <strong>ILLAM Shop</strong>
                      <small>Cameras, paint, tools & site essentials</small>
                    </span>
                    <ChevronRight size={19} />
                  </a>
                  <AppInstall />
                  <div className="more-list">
                    <button
                      className="more-row"
                      onClick={() => download("csv")}
                    >
                      <Download size={22} />
                      <span className="grow">
                        <strong>Download expenses</strong>
                        <small>Spreadsheet-friendly CSV</small>
                      </span>
                      <ChevronRight size={19} />
                    </button>
                    <button
                      className="more-row"
                      onClick={() => download("json")}
                    >
                      <FileText size={22} />
                      <span className="grow">
                        <strong>Export project data</strong>
                        <small>Save a copy of your records</small>
                      </span>
                      <ChevronRight size={19} />
                    </button>
                    <button
                      className="more-row"
                      onClick={() =>
                        user
                          ? run(async () => {
                              const result = await authClient.signOut();
                              if (result.error)
                                throw new Error(
                                  result.error.message ||
                                    "Could not sign out. Please try again.",
                                );
                              window.location.replace("/");
                            })
                          : setAuthOpen(true)
                      }
                    >
                      {user ? <LogOut size={22} /> : <Users size={22} />}
                      <span className="grow">
                        <strong>
                          {user ? "Sign out" : "Sign in or create account"}
                        </strong>
                        <small>
                          {user?.email || "Start your own home project"}
                        </small>
                      </span>
                      <ChevronRight size={19} />
                    </button>
                  </div>
                  <p className="app-version">
                    ILLAM · Made for the everyday work of building.
                  </p>
                </>
              )}
              {view !== "overview" &&
                view !== "settings" &&
                view !== "more" &&
                view !== "messages" && (
                  <>
                    {view === "transactions" && (
                      <>
                        <section className="money-summary">
                          <div>
                            <span>Available</span>
                            <strong>{fmt(f.available)}</strong>
                          </div>
                          <div>
                            <span>Spent</span>
                            <strong>{fmt(f.spent)}</strong>
                          </div>
                        </section>
                        <div className="money-actions">
                          {editable && (
                            <>
                              <button
                                className="button primary"
                                onClick={() =>
                                  add("transactions", { kind: "Expense" })
                                }
                              >
                                <Plus size={19} /> Expense
                              </button>
                              <button
                                className="button"
                                onClick={() =>
                                  add("transactions", {
                                    kind: "Contribution",
                                    category: "Funding",
                                    to: "House fund",
                                  })
                                }
                              >
                                <ArrowDownLeft size={19} /> Add funds
                              </button>
                            </>
                          )}
                        </div>
                        <FundAccounts
                          project={project}
                          fmt={fmt}
                          onSave={save}
                          busy={busy}
                        />
                        <label className="fund-filter">
                          Show ledger for
                          <select
                            value={fundFilter}
                            onChange={(e) => setFundFilter(e.target.value)}
                          >
                            <option value="all">All fund accounts</option>
                            {fundNames(project).map((a) => (
                              <option key={a}>{a}</option>
                            ))}
                          </select>
                        </label>
                        <details className="plain-details">
                          <summary>Budget & account balances</summary>
                          <div className="account-balances">
                            {Object.entries(accountBalances(project)).map(
                              ([name, balance]) => (
                                <div key={name}>
                                  <span>{name}</span>
                                  <strong>{fmt(balance)}</strong>
                                </div>
                              ),
                            )}
                          </div>
                          <p>
                            Budget: {fmt(project.budget)} · Forecast:{" "}
                            {fmt(f.forecast)}
                          </p>
                          <small>
                            Transfers move money between accounts. They don’t
                            count as spending.
                          </small>
                        </details>
                      </>
                    )}
                    {view !== "materials" && (
                      <div className="section-toolbar">
                        <div className="search-box">
                          <Search size={19} />
                          <input
                            aria-label="Search entries"
                            placeholder="Find an entry…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                          {search && (
                            <button
                              className="icon-button"
                              aria-label="Clear search"
                              onClick={() => setSearch("")}
                            >
                              <X size={18} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {view === "cameras" && (
                      <p className="page-description">
                        Add a secure viewing link from your camera provider.
                      </p>
                    )}
                    {view === "stages" && (
                      <details className="plain-details">
                        <summary>About progress & cost estimates</summary>
                        <p>
                          Progress is entered by your team. Remaining estimates
                          should exclude amounts already in approved payment
                          requests.
                        </p>
                      </details>
                    )}
                    {view === "transactions" && editable && (
                      <button
                        className="import-launch"
                        onClick={() => setImportOpen(true)}
                      >
                        <FileText size={22} />
                        <span>
                          <strong>Read a bill or statement</strong>
                          <small>PDF, photo or CSV → review → save</small>
                        </span>
                        <ChevronRight size={18} />
                      </button>
                    )}
                    {view === "stages" && (
                      <div className="stage-guide">
                        <h3>Plan the way you build</h3>
                        <p>
                          Create the stages your home needs. Names, dates,
                          progress and budgets can be changed anytime.
                        </p>
                        {editable && (
                          <div className="stage-presets">
                            {starterStageNames
                              .filter(
                                (name) =>
                                  !project.stages.some(
                                    (s) =>
                                      String(s.title).toLowerCase() ===
                                      name.toLowerCase(),
                                  ),
                              )
                              .map((name) => (
                                <button
                                  className="button"
                                  key={name}
                                  onClick={() => add("stages", { title: name })}
                                >
                                  <Plus size={14} />
                                  {name}
                                </button>
                              ))}
                          </div>
                        )}
                        <small>
                          Stage money-in is tagged funding, not a separate bank
                          balance. Transfers never count as spending. Stage
                          budgets do not change the whole-home budget.
                        </small>
                      </div>
                    )}
                    {view !== "materials" &&
                      linkedSections.includes(view as Section) && (
                        <label className="stage-filter">
                          Filter by stage
                          <select
                            value={stageFilter}
                            onChange={(e) => setStageFilter(e.target.value)}
                          >
                            <option value="all">All stages</option>
                            <option value="">
                              Whole project / not assigned
                            </option>
                            {project.stages.map((stage) => (
                              <option key={stage.id} value={stage.id}>
                                {stage.title}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    {view === "transactions" && stageFilter !== "all" && (
                      <div className="stage-totals">
                        <span>
                          Spent
                          <strong>
                            {fmt(stageSummary(project, stageFilter).spent)}
                          </strong>
                        </span>
                        <span>
                          Money in
                          <strong>
                            {fmt(stageSummary(project, stageFilter).funds)}
                          </strong>
                        </span>
                        <span>
                          Payments due
                          <strong>
                            {fmt(stageSummary(project, stageFilter).due)}
                          </strong>
                        </span>
                      </div>
                    )}
                    {view === "updates" && (
                      <OwnerAttendance
                        project={project}
                        members={members}
                        onSave={save}
                      />
                    )}
                    {view === "people" && accessPanel()}
                    {view === "people" && (
                      <div className="info-note">
                        <p>
                          Contacts are your address book. To let someone sign
                          in, grant a role in Project access. Only you see
                          reserves, fund balances and incoming money. Architects
                          can see project spending.
                        </p>
                        <button
                          className="button"
                          onClick={() => navigate("settings")}
                        >
                          Manage project access
                        </button>
                      </div>
                    )}
                    {sectionContent(view)}
                    {(view === "payments" || view === "transactions") && (
                      <FinancialHistory project={project} />
                    )}
                  </>
                )}
              {view === "messages" && active && user && (
                <ProjectMessages
                  key={active.id}
                  projectId={active.id}
                  userId={user.id}
                />
              )}
              {view === "settings" && (
                <div className="settings-grid">
                  <section className="panel settings-panel">
                    <h2>About your home</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        run(async () => {
                          await save({
                            ...project,
                            name: String(data.get("name")).trim(),
                            location: String(data.get("location")),
                            budget: Number(data.get("budget")),
                            reserve: Number(data.get("reserve")),
                            currency: String(data.get("currency")),
                            target: String(data.get("target")),
                          });
                        });
                      }}
                    >
                      <label>
                        Home name
                        <input
                          name="name"
                          defaultValue={project.name}
                          required
                          maxLength={100}
                          disabled={!editable}
                        />
                      </label>
                      <label>
                        Location
                        <input
                          name="location"
                          defaultValue={project.location}
                          disabled={!editable}
                        />
                      </label>
                      <div className="form-two">
                        <label>
                          Total budget
                          <input
                            name="budget"
                            type="number"
                            min="0"
                            step="0.01"
                            defaultValue={project.budget}
                            disabled={!editable}
                          />
                        </label>
                        <label>
                          Minimum reserve
                          <input
                            name="reserve"
                            type="number"
                            min="0"
                            step="0.01"
                            defaultValue={project.reserve}
                            disabled={!editable}
                          />
                        </label>
                      </div>
                      <div className="form-two">
                        <label>
                          Currency
                          <select
                            name="currency"
                            defaultValue={project.currency}
                            disabled={!editable}
                          >
                            {["INR", "AED", "USD", "GBP", "EUR"].map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Target completion
                          <input
                            type="date"
                            name="target"
                            defaultValue={project.target}
                            disabled={!editable}
                          />
                        </label>
                      </div>
                      <p className="field-hint">
                        Changing currency relabels values; it does not convert
                        amounts. Dates follow the India construction-site
                        calendar.
                      </p>
                      <button
                        className="button primary"
                        disabled={busy || !editable}
                      >
                        Save settings
                      </button>
                    </form>
                  </section>
                  <div>
                    <section className="panel settings-panel">
                      <h2>Workspace & data</h2>
                      <p>
                        {mode === "demo"
                          ? "You are exploring a sample home. Sign in to save your real project securely."
                          : "Your project is saved in Neon. Refresh to load changes made by collaborators."}
                      </p>
                      {mode === "cloud" && (
                        <>
                          <label>
                            Switch home
                            <select
                              value={active?.id || ""}
                              onChange={(e) =>
                                run(() => loadCloud(e.target.value))
                              }
                            >
                              {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            className="button"
                            onClick={newHome}
                            disabled={busy}
                          >
                            <Plus size={16} /> Another home
                          </button>
                        </>
                      )}
                      <div className="settings-actions">
                        <button
                          className="button"
                          onClick={() => download("json")}
                        >
                          <Download size={16} /> Export project
                        </button>
                        <button
                          className="button"
                          onClick={() => download("csv")}
                        >
                          Export ledger CSV
                        </button>
                      </div>
                      {mode === "demo" && (
                        <button
                          className="button primary"
                          onClick={() => setAuthOpen(true)}
                        >
                          Sign in / create account
                        </button>
                      )}
                    </section>
                    {accessPanel()}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          className={group === "home" ? "active" : ""}
          aria-current={group === "home" ? "page" : undefined}
          onClick={() => navigate("overview")}
        >
          <House size={23} />
          <span>Home</span>
        </button>
        <button
          className={group === "money" ? "active" : ""}
          aria-current={group === "money" ? "page" : undefined}
          onClick={() => navigate("transactions")}
        >
          <Wallet size={23} />
          <span>Money</span>
        </button>
        <button
          className="central-add"
          aria-label="Add an entry"
          disabled={!editable}
          onClick={() => setQuickAdd(true)}
        >
          <Plus size={28} />
        </button>
        <button
          className={group === "site" ? "active" : ""}
          aria-current={group === "site" ? "page" : undefined}
          onClick={() => navigate("updates")}
        >
          <HardHat size={23} />
          <span>Site</span>
        </button>
        <button
          className={group === "more" ? "active" : ""}
          aria-current={group === "more" ? "page" : undefined}
          onClick={() => navigate("more")}
        >
          <MoreHorizontal size={25} />
          <span>More</span>
        </button>
      </nav>
      {quickAdd && (
        <Modal
          title="What would you like to add?"
          close={() => setQuickAdd(false)}
        >
          <div className="add-menu">
            {[
              {
                section: "transactions",
                kind: "Expense",
                label: "An expense",
                note: "Record money you paid",
                Icon: ArrowUpRight,
              },
              {
                section: "transactions",
                kind: "Contribution",
                label: "Money added",
                note: "Add funds to your home",
                Icon: ArrowDownLeft,
              },
              {
                section: "transactions",
                kind: "Transfer",
                label: "A transfer",
                note: "Move money to a supervisor or account",
                Icon: ArrowLeftRight,
              },
              {
                section: "payments",
                label: "A payment request",
                note: "An upcoming bill or milestone",
                Icon: ClipboardCheck,
              },
              {
                section: "updates",
                label: "A site update",
                note: "Work done, photos or a problem",
                Icon: Camera,
              },
              {
                section: "materials",
                label: "A material",
                note: "Track received and used stock",
                Icon: Package,
              },
            ].map((item) => (
              <button
                key={item.label}
                className="more-row"
                onClick={() =>
                  add(
                    item.section as Section,
                    item.kind
                      ? {
                          kind: item.kind,
                          category:
                            item.kind === "Contribution"
                              ? "Funding"
                              : item.kind === "Transfer"
                                ? "Transfer"
                                : "Materials",
                          to: item.kind === "Contribution" ? "House fund" : "",
                        }
                      : undefined,
                  )
                }
              >
                <item.Icon size={24} />
                <span className="grow">
                  <strong>{item.label}</strong>
                  <small>{item.note}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      {fundRow && (
        <Modal title="Change fund account" close={() => setFundRow(null)}>
          <p>
            {fundRow.party} · {fmt(Number(fundRow.amount))}
          </p>
          <p className="field-hint">
            This only changes which fund account the entry belongs to. The
            amount, date and total project spending stay the same. The change is
            recorded in history.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              run(async () => {
                await save(
                  reassignFundAccount(
                    project,
                    fundRow.id,
                    String(values.get("from") || ""),
                    String(values.get("to") || ""),
                  ),
                );
                setFundRow(null);
              });
            }}
          >
            {fundRow.kind !== "Contribution" && (
              <label>
                Paid from account
                <select
                  name="from"
                  required
                  defaultValue={fundName(fundRow.from)}
                >
                  {fundNames(project).map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            )}
            {fundRow.kind !== "Expense" && (
              <label>
                Receiving account
                <select name="to" required defaultValue={fundName(fundRow.to)}>
                  {fundNames(project).map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            )}
            <button className="button primary full" disabled={busy}>
              Save account change
            </button>
            {error && (
              <p className="error-banner" role="alert">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
      {payRow && (
        <Modal
          title={
            payRow.requestType === "Reimbursement"
              ? "Record reimbursement paid"
              : "Record payment made"
          }
          close={() => setPayRow(null)}
        >
          <p>
            {payRow.title} · {fmt(Number(payRow.amount))}
          </p>
          <p className="field-hint">
            Use this after you have paid. This records one expense; it does not
            send money.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              run(async () => {
                const next = settlePayment(project, payRow.id);
                const paidDate = String(values.get("paidDate"));
                const reference = String(values.get("reference") || "");
                next.transactions = next.transactions.map((t) =>
                  t.paymentId === payRow.id
                    ? {
                        ...t,
                        from: String(values.get("account")),
                        date: paidDate,
                        note:
                          String(t.note) +
                          (reference ? " · Reference: " + reference : ""),
                      }
                    : t,
                );
                next.payments = next.payments.map((p) =>
                  p.id === payRow.id
                    ? {
                        ...p,
                        account: String(values.get("account")),
                        paidDate,
                        paymentReference: reference,
                      }
                    : p,
                );
                await save(next);
                setPayRow(null);
              });
            }}
          >
            <label>
              Paid from
              <select name="account" required defaultValue="">
                <option value="" disabled>
                  Choose a fund account
                </option>
                {fundNames(project).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Payment date
              <input
                name="paidDate"
                type="date"
                required
                max={day()}
                defaultValue={day()}
              />
            </label>
            <label>
              Payment reference (optional)
              <input
                name="reference"
                maxLength={200}
                placeholder="UPI / bank reference or cash receipt"
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary full" disabled={busy}>
              Confirm paid · {fmt(Number(payRow.amount))}
            </button>
          </form>
        </Modal>
      )}
      {reviewRow && (
        <Modal title="Decline this request" close={() => setReviewRow(null)}>
          <p>
            {reviewRow.title} · {fmt(Number(reviewRow.amount))}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const note = String(
                new FormData(e.currentTarget).get("reviewNote"),
              );
              run(async () => {
                await save({
                  ...project,
                  payments: project.payments.map((r) =>
                    r.id === reviewRow.id
                      ? { ...r, status: "Rejected", reviewNote: note }
                      : r,
                  ),
                });
                setReviewRow(null);
              });
            }}
          >
            <label>
              Reason / what needs to change
              <textarea name="reviewNote" required maxLength={1000} />
            </label>
            <button className="button destructive" disabled={busy}>
              Decline request
            </button>
          </form>
        </Modal>
      )}
      {importOpen && (
        <Modal
          title="Read a bill or statement"
          close={() => setImportOpen(false)}
        >
          <ImportExpenses
            existing={project.transactions}
            stages={project.stages}
            accounts={fundNames(project)}
            onSave={async (rows) => {
              await save({
                ...project,
                transactions: [...project.transactions, ...rows],
              });
              setImportOpen(false);
            }}
          />
        </Modal>
      )}
      {modal && (
        <Modal
          title={
            modal.row
              ? "Edit entry"
              : modal.section === "transactions"
                ? "Record money"
                : actionTitle[modal.section]
          }
          close={() => setModal(null)}
        >
          <form onSubmit={rowSubmit}>
            <div className="form-grid">
              {modal.section === "transactions" ? (
                <QuickMoneyForm
                  row={modal.row}
                  defaults={modal.defaults}
                  currency={project.currency}
                  accounts={fundNames(project)}
                />
              ) : modal.section === "updates" ? (
                <QuickSiteForm
                  row={modal.row}
                  author={user?.email.split("@")[0] || "Homeowner"}
                />
              ) : (
                <>
                  {fields[modal.section].map((field) => (
                    <FormField
                      key={field.key}
                      field={field}
                      value={
                        modal.row?.[field.key] ??
                        modal.defaults?.[field.key] ??
                        (field.type === "date"
                          ? modal.section === "stages"
                            ? ""
                            : day()
                          : field.key === "account" || field.key === "from"
                            ? "House fund"
                            : field.key === "version"
                              ? "1"
                              : field.type === "number"
                                ? 0
                                : undefined)
                      }
                    />
                  ))}
                </>
              )}
              {modal.section === "payments" && (
                <label>
                  Request type
                  <select
                    name="requestType"
                    defaultValue={modal.row?.requestType || "Payment"}
                  >
                    <option>Payment</option>
                    <option>Reimbursement</option>
                  </select>
                </label>
              )}
              {modal.section !== "stages" && (
                <StageSelect
                  stages={project.stages}
                  value={modal.row?.stageId ?? modal.defaults?.stageId}
                />
              )}
              {(modal.section === "documents" ||
                modal.section === "updates") && (
                <label className="full-width">
                  {modal.section === "updates"
                    ? "Add a photo (optional)"
                    : "Attach a file (PDF or image)"}
                  <input
                    type="file"
                    name="file"
                    accept={
                      modal.section === "updates"
                        ? "image/jpeg,image/png,image/webp"
                        : "application/pdf,image/jpeg,image/png,image/webp"
                    }
                    disabled={mode === "demo"}
                  />
                  <small>
                    Up to 3 MB.{" "}
                    {mode === "demo"
                      ? "Sign in to upload; demo supports links."
                      : "Accessible only to project members."}
                  </small>
                </label>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="button"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button className="button primary" disabled={busy}>
                {busy ? "Saving…" : "Save entry"}
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
      {authOpen && !verifyEmail && resetStep === "none" && (
        <Modal
          title={signup ? "Create your account" : "Sign in"}
          close={() => setAuthOpen(false)}
        >
          <p className="modal-intro">
            Use your email to save and share your home project.
          </p>
          <form onSubmit={authenticate}>
            {signup && (
              <label>
                Your name
                <input name="name" required autoComplete="name" />
              </label>
            )}
            <label>
              Email
              <input name="email" type="email" required autoComplete="email" />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={signup ? "new-password" : "current-password"}
              />
            </label>
            <button
              className="button primary full"
              disabled={busy || !configured}
            >
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </button>
            {!configured && (
              <p className="form-error">
                Cloud configuration is not available on this deployment.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className="text-link auth-toggle"
              onClick={() => setSignup(!signup)}
            >
              {signup
                ? "Already have an account? Sign in"
                : "New here? Create an account"}
            </button>
            {!signup && (
              <button
                type="button"
                className="text-link auth-toggle"
                onClick={() => setResetStep("email")}
              >
                Forgot your password?
              </button>
            )}
          </form>
        </Modal>
      )}
      {authOpen && verifyEmail && (
        <Modal
          title="Verify your email"
          close={() => {
            setAuthOpen(false);
            setVerifyEmail("");
          }}
        >
          <p>Enter the code sent to {verifyEmail}.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run(async () => {
                const r = await authClient.emailOtp.verifyEmail({
                  email: verifyEmail,
                  otp: String(data.get("otp")),
                });
                if (r.error)
                  throw new Error(r.error.message || "Verification failed");
                setVerifyEmail("");
                setSignup(false);
                const session = await api("session");
                if (session.user) {
                  setUser(session.user);
                  await loadCloud();
                  setAuthOpen(false);
                } else setNotice("Email verified. You can sign in now.");
              });
            }}
          >
            <label>
              Verification code
              <input
                name="otp"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
            <button className="button primary full" disabled={busy}>
              Verify email
            </button>
          </form>
          <button
            className="text-link auth-toggle"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await authClient.sendVerificationEmail({
                  email: verifyEmail,
                  callbackURL: window.location.origin + "/",
                });
                if (r.error)
                  throw new Error(r.error.message || "Could not resend code");
                setNotice("A new verification code has been sent.");
              })
            }
          >
            Resend code
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
      {authOpen && resetStep !== "none" && (
        <Modal
          title="Reset your password"
          close={() => {
            setAuthOpen(false);
            setResetStep("none");
          }}
        >
          <p>
            {resetStep === "email"
              ? "We will email you a code to reset your password."
              : "Enter the code sent to " + resetEmail + "."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run(async () => {
                if (resetStep === "email") {
                  const email = String(data.get("email"));
                  const r = await authClient.forgetPassword.emailOtp({ email });
                  if (r.error)
                    throw new Error(
                      r.error.message || "Unable to send reset code",
                    );
                  setResetEmail(email);
                  setResetStep("code");
                } else {
                  const r = await authClient.emailOtp.resetPassword({
                    email: resetEmail,
                    otp: String(data.get("otp")),
                    password: String(data.get("password")),
                  });
                  if (r.error)
                    throw new Error(
                      r.error.message || "Unable to reset password",
                    );
                  setResetStep("none");
                  setSignup(false);
                  setNotice("Password reset. Sign in with your new password.");
                }
              });
            }}
          >
            {resetStep === "email" ? (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              </label>
            ) : (
              <>
                <label>
                  Reset code
                  <input
                    name="otp"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                  />
                </label>
                <label>
                  New password
                  <input
                    name="password"
                    type="password"
                    minLength={8}
                    required
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
            <button className="button primary full" disabled={busy}>
              {resetStep === "email" ? "Send reset code" : "Reset password"}
            </button>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </form>
          <button
            className="text-link auth-toggle"
            onClick={() => setResetStep("none")}
          >
            Back to sign in
          </button>
        </Modal>
      )}
      {deleteRow && (
        <Modal
          title={
            deleteRow.section === "stages"
              ? "Are you sure you want to delete this stage?"
              : ["payments", "transactions"].includes(deleteRow.section)
                ? "Remove this financial entry?"
                : "Delete this entry?"
          }
          close={() => setDeleteRow(null)}
        >
          <p>
            This removes “{deleteRow.row.title || deleteRow.row.party}” from the
            active list.{" "}
            {["payments", "transactions"].includes(deleteRow.section)
              ? "The original entry and removal reason stay in History. Any linked paid expense is also removed from active totals. This changes the records only; it does not reverse a bank payment."
              : "This cannot be undone."}
          </p>
          {["payments", "transactions"].includes(deleteRow.section) && (
            <label>
              Reason for removal
              <textarea
                value={removalReason}
                onChange={(e) => setRemovalReason(e.target.value)}
                maxLength={1000}
                required
              />
            </label>
          )}
          {deleteRow.section === "stages" && (
            <p>
              {stageLinkCount(project, deleteRow.row.id)} linked records will
              move to “Whole project / not assigned”. Expenses, money received,
              bills and site records are kept. Overall money totals stay the
              same; this stage’s budget and remaining estimate are removed from
              the plan.
            </p>
          )}
          <div className="modal-footer">
            <button className="button" onClick={() => setDeleteRow(null)}>
              {deleteRow.section === "stages" ? "Keep stage" : "Keep entry"}
            </button>
            <button
              disabled={
                busy ||
                (["payments", "transactions"].includes(deleteRow.section) &&
                  !removalReason.trim())
              }
              className="button destructive"
              onClick={() =>
                run(async () => {
                  await save(
                    deleteRow.section === "stages"
                      ? removeStage(project, deleteRow.row.id)
                      : {
                          ...project,
                          [deleteRow.section]: project[
                            deleteRow.section
                          ].filter((r) => r.id !== deleteRow.row.id),
                        },
                    removalReason,
                  );
                  setDeleteRow(null);
                })
              }
            >
              {deleteRow.section === "stages"
                ? "Delete stage"
                : ["payments", "transactions"].includes(deleteRow.section)
                  ? "Remove & keep history"
                  : "Delete entry"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function FormField({
  field,
  value,
}: {
  field: Field;
  value?: string | number;
}) {
  return (
    <label className={field.type === "textarea" ? "full-width" : ""}>
      {field.label}
      {field.type === "select" ? (
        <select name={field.key} defaultValue={value} required={field.required}>
          {field.options?.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea
          name={field.key}
          defaultValue={value}
          required={field.required}
          rows={3}
          maxLength={3000}
        />
      ) : (
        <input
          name={field.key}
          type={field.type || "text"}
          inputMode={field.type === "number" ? "decimal" : undefined}
          defaultValue={value}
          required={field.required}
          min={
            field.key === "amount" ? 0 : field.type === "number" ? 0 : undefined
          }
          max={field.key === "progress" ? 100 : undefined}
          step={field.type === "number" ? "0.01" : undefined}
          maxLength={500}
        />
      )}{" "}
      {field.hint && <small>{field.hint}</small>}
    </label>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      old?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const nodes = Array.from(
            ref.current?.querySelectorAll<HTMLElement>(
              "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary",
            ) || [],
          );
          if (e.shiftKey && document.activeElement === nodes[0]) {
            e.preventDefault();
            nodes.at(-1)?.focus();
          } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
            e.preventDefault();
            nodes[0]?.focus();
          }
        }}
      >
        <div className="modal-heading">
          <h2>{title}</h2>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={close}
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
