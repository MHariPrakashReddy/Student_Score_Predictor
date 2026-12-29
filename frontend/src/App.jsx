import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";
import {
  GraduationCap,
  ShieldCheck,
  UserRound,
  BookOpenCheck,
  Shield,
  LogIn,
  LogOut,
  SlidersHorizontal,
  FileSpreadsheet,
  BarChart3,
  Database,
  Code2,
  RotateCcw,
  Save,
  Sparkles,
  UploadCloud,
  Download,
  RefreshCw,
  Copy,
  Play,
} from "lucide-react";
import { api, setAuthToken } from "./api/client";

const ROLE_CONFIG = {
  student: {
    label: "Student",
    tabs: ["predictor", "records"],
    banner:
      "Student Portal — Personal exam score simulator, study recommendations, and your academic record.",
    badge: "Scope: Personal View",
    avatarBg: "bg-indigo-600",
    defaultEmail: "aarav.sharma@academy.edu",
    defaultPwd: "student123",
  },
  teacher: {
    label: "Teacher",
    tabs: ["predictor", "batch", "analytics", "records"],
    banner:
      "Faculty Portal — Run individual & batch CSV risk predictions, review model accuracy, and log exam outcomes.",
    badge: "Scope: Classroom & Cohort",
    avatarBg: "bg-emerald-600",
    defaultEmail: "dr.meera.nair@academy.edu",
    defaultPwd: "teacher123",
  },
  admin: {
    label: "Administrator",
    tabs: ["predictor", "batch", "analytics", "records", "admin", "api"],
    banner:
      "Administration Portal — Full institutional access: user governance, audit trail, model retraining, and API controls.",
    badge: "Scope: Full System Admin",
    avatarBg: "bg-slate-900",
    defaultEmail: "admin.vikram@academy.edu",
    defaultPwd: "admin123",
  },
};

const DEFAULT_FORM = {
  student_id: "STU-2041",
  student_name: "Aarav Sharma",
  study_hours: 18,
  attendance: 88,
  previous_score: 76,
  assignments_completed: 85,
  sleep_hours: 7.5,
  practice_tests: 6,
  tutoring: "Weekly",
  resources: "Full",
  extracurricular: "Balanced",
  model_type: "ridge",
};

const SAMPLE_BATCH_CSV = [
  "student_id,student_name,study_hours,attendance,previous_score,assignments_completed,sleep_hours,practice_tests,tutoring,resources,extracurricular",
  "STU-3001,Ananya Patel,24,95,88,94,7.8,10,Weekly,Full,Balanced",
  "STU-3002,Rohan Verma,8,64,54,58,5.5,2,None,Limited,Heavy",
  "STU-3003,Maya Chen,19,90,79,86,7.5,7,None,Standard,Balanced",
  "STU-3004,Liam Brooks,13,76,66,72,6.5,4,Weekly,Standard,None",
  "STU-3005,Priya Reddy,27,96,91,98,8.0,12,Intensive,Full,Balanced",
  "STU-3006,Kabir Singh,6,58,48,50,5.0,1,None,Limited,Heavy",
  "STU-3007,Diya Nair,15,82,71,78,7.0,5,None,Standard,Balanced",
  "STU-3008,Sophia Kim,26,97,92,96,8.0,11,Weekly,Full,Balanced",
].join("\n");

const RISK_STYLES = {
  "High Achieving": { badge: "bg-emerald-100 text-emerald-700", ring: "#10b981" },
  "On Track": { badge: "bg-indigo-100 text-indigo-700", ring: "#4f46e5" },
  "Needs Support": { badge: "bg-amber-100 text-amber-700", ring: "#f59e0b" },
  "At Risk": { badge: "bg-rose-100 text-rose-700", ring: "#f43f5e" },
};

function formatFeatureName(name) {
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loginRole, setLoginRole] = useState("student");
  const [loginEmail, setLoginEmail] = useState(ROLE_CONFIG.student.defaultEmail);
  const [loginPwd, setLoginPwd] = useState(ROLE_CONFIG.student.defaultPwd);
  const [showPwd, setShowPwd] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState("predictor");
  const [form, setForm] = useState(DEFAULT_FORM);
  const [prediction, setPrediction] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [records, setRecords] = useState([]);
  const [recordSearch, setRecordSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [batchRes, setBatchRes] = useState(null);
  const [batchSearch, setBatchSearch] = useState("");
  const [portalUsers, setPortalUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "student" });
  const [auditLogs, setAuditLogs] = useState([
    { time: "09:00 AM", actor: "System", role: "admin", action: "Connected React portal to FastAPI + scikit-learn backend." },
  ]);
  const [modalRec, setModalRec] = useState(null);
  const [modalScore, setModalScore] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const addAudit = (action, actorOverride) => {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setAuditLogs((prev) => [
      {
        time,
        actor: actorOverride?.name || user?.name || "System",
        role: actorOverride?.role || user?.role || "system",
        action,
      },
      ...prev.slice(0, 39),
    ]);
  };

  // Restore session if token exists
  useEffect(() => {
    api
      .me()
      .then((me) => {
        setUser({
          name: me.name,
          email: me.sub,
          role: me.role,
          student_id: me.student_id,
        });
      })
      .catch(() => {
        setAuthToken(null);
      });
  }, []);

  // Fetch prediction whenever form changes and user is signed in
  useEffect(() => {
    if (!user) return;
    api
      .predict(form)
      .then(setPrediction)
      .catch((e) => notify(e.message, "error"));
  }, [form, user]);

  // Fetch metrics, records, and admin users on login
  useEffect(() => {
    if (!user) return;
    api.getMetrics(form.model_type).then(setMetrics).catch(() => {});
    api.listStudents().then(setRecords).catch(() => {});
    if (user.role === "admin") {
      api.listUsers().then(setPortalUsers).catch(() => {});
    }
    const allowed = ROLE_CONFIG[user.role]?.tabs || ["predictor"];
    if (!allowed.includes(tab)) setTab("predictor");
  }, [user]);

  const handleSelectLoginRole = (role) => {
    setLoginRole(role);
    setLoginEmail(ROLE_CONFIG[role].defaultEmail);
    setLoginPwd(ROLE_CONFIG[role].defaultPwd);
    setLoginError("");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setLoginError("");
    try {
      const data = await api.login(loginEmail.trim(), loginPwd, loginRole);
      setAuthToken(data.access_token);
      setUser(data.user);
      if (data.user.role === "student") {
        setForm((f) => ({
          ...f,
          student_name: data.user.name,
          student_id: data.user.student_id || "STU-2041",
        }));
      }
      addAudit(`Signed in to ${data.user.role.toUpperCase()} portal.`, data.user);
      notify(`Welcome back, ${data.user.name} (${ROLE_CONFIG[data.user.role].label})`, "success");
    } catch (err) {
      setLoginError(err.message || "Invalid email or password.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = () => {
    addAudit("Signed out of portal.");
    setAuthToken(null);
    setUser(null);
    setTab("predictor");
    notify("Signed out safely");
  };

  const handleQuickSwitch = async () => {
    if (!user) return;
    const order = ["student", "teacher", "admin"];
    const nextRole = order[(order.indexOf(user.role) + 1) % order.length];
    const cfg = ROLE_CONFIG[nextRole];
    try {
      const data = await api.login(cfg.defaultEmail, cfg.defaultPwd, nextRole);
      setAuthToken(data.access_token);
      setUser(data.user);
      setTab("predictor");
      addAudit(`Switched active session to ${nextRole.toUpperCase()} (${data.user.name}).`, data.user);
      notify(`Switched to ${data.user.name} (${cfg.label})`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleSavePrediction = async () => {
    try {
      const saved = await api.saveStudent(form);
      setRecords((prev) => [saved, ...prev]);
      addAudit(`Saved prediction for ${saved.student_name} (${saved.predicted_score}).`);
      notify(`Saved ${saved.student_name} (${saved.predicted_score}) to database`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleCsvFile = async (file) => {
    try {
      const res = await api.predictBatch(file, form.model_type);
      setBatchRes(res);
      addAudit(`Ran batch CSV scoring on ${res.count} students.`);
      notify(`Scored ${res.count} students from CSV`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleLoadSampleBatch = () => {
    const blob = new Blob([SAMPLE_BATCH_CSV], { type: "text/csv" });
    const file = new File([blob], "sample_cohort.csv", { type: "text/csv" });
    handleCsvFile(file);
  };

  const handleRetrain = async () => {
    try {
      const res = await api.retrain();
      const updated = await api.getMetrics(form.model_type);
      setMetrics(updated);
      addAudit(`Retrained ML models on ${res.training_samples} samples.`);
      notify(`Retrained all models on ${res.training_samples} samples`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeleteRecord = async (id) => {
    try {
      await api.deleteStudent(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      addAudit(`Deleted student record #${id}.`);
      notify("Record deleted");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleConfirmActualScore = async () => {
    const num = Number(modalScore);
    if (isNaN(num) || num < 0 || num > 100) {
      notify("Enter a valid score between 0 and 100", "error");
      return;
    }
    try {
      const updated = await api.updateStudent(modalRec.id, { actual_score: num });
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      addAudit(`Logged actual score ${num} for ${updated.student_name}.`);
      notify(`Saved actual score (${num}) for ${updated.student_name}`, "success");
      setModalRec(null);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createUser(newUser);
      setPortalUsers((prev) => [created, ...prev]);
      setNewUser({ name: "", email: "", role: "student" });
      addAudit(`Created ${created.role} account for ${created.email}.`);
      notify(`Added ${created.name} (${created.role})`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleToggleUser = async (userId) => {
    try {
      const updated = await api.toggleUser(userId);
      setPortalUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      addAudit(`${updated.active ? "Activated" : "Suspended"} ${updated.email}.`);
      notify(`${updated.name} is now ${updated.active ? "Active" : "Suspended"}`);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (user?.role === "student") {
        const isSelf =
          r.student_name.toLowerCase() === user.name.toLowerCase() ||
          (user.student_id && r.student_id === user.student_id);
        if (!isSelf) return false;
      }
      const q = recordSearch.trim().toLowerCase();
      const matchQ =
        !q || r.student_name.toLowerCase().includes(q) || r.student_id.toLowerCase().includes(q);
      const matchRisk = riskFilter === "ALL" || r.risk_level === riskFilter;
      return matchQ && matchRisk;
    });
  }, [records, user, recordSearch, riskFilter]);

  const filteredBatch = useMemo(() => {
    if (!batchRes?.results) return [];
    const q = batchSearch.trim().toLowerCase();
    return batchRes.results.filter(
      (r) => !q || r.student_name.toLowerCase().includes(q) || r.student_id.toLowerCase().includes(q)
    );
  }, [batchRes, batchSearch]);

  const copyPayload = () => {
    const text = JSON.stringify({ request: { endpoint: "POST /api/predict", body: form }, response: prediction }, null, 2);
    navigator.clipboard?.writeText(text);
    notify("Copied JSON payload", "success");
  };

  // =========================================================
  // LOGIN PORTAL VIEW
  // =========================================================
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Left Institutional Brand Panel */}
        <div className="flex flex-col justify-between bg-slate-900 px-8 py-10 text-white lg:w-5/12 lg:px-12 lg:py-14">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-tight">EduPredict Portal</p>
                <p className="text-xs text-slate-400">Oakridge Academic Intelligence System</p>
              </div>
            </div>

            <h2 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Predictive analytics for every classroom and campus.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Sign in with your institutional role to forecast exam performance, run batch cohort risk checks, log actual outcomes, and govern ML models.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-3.5">
                <p className="text-xl font-extrabold text-indigo-400">120+</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Active Cohort</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-3.5">
                <p className="text-xl font-extrabold text-emerald-400">4 ML</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Live Models</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-3.5">
                <p className="text-xl font-extrabold text-amber-400">RBAC</p>
                <p className="mt-0.5 text-[11px] text-slate-400">3 Portal Roles</p>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-800 pt-5 text-xs text-slate-400">
            <p className="font-semibold text-slate-300">Role-Based Access Control</p>
            <p className="mt-1">
              Students view personal forecasts &amp; study plans • Teachers run class CSV scoring &amp; records • Administrators govern users, audit logs &amp; model retraining.
            </p>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-10 sm:px-10">
          <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Institutional Sign-In
              </span>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                Sign in to EduPredict
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Choose your portal role below and sign in with your account credentials.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "student", label: "Student", Icon: UserRound },
                { key: "teacher", label: "Teacher", Icon: BookOpenCheck },
                { key: "admin", label: "Admin", Icon: Shield },
              ].map(({ key, label, Icon }) => {
                const active = loginRole === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectLoginRole(key)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-center transition ${
                      active
                        ? "border-2 border-indigo-600 bg-indigo-50/70"
                        : "border border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? "text-indigo-600" : "text-slate-600"}`} />
                    <span className={`text-xs font-bold ${active ? "text-indigo-900" : "text-slate-700"}`}>
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Institutional Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline"
                  >
                    {showPwd ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  value={loginPwd}
                  onChange={(e) => setLoginPwd(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {loginError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {authLoading ? "Signing in..." : `Sign In as ${ROLE_CONFIG[loginRole].label}`}
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-bold text-slate-700">Demo Accounts (click a role card above to auto-fill):</p>
              <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                <p><strong className="text-slate-800">Student:</strong> aarav.sharma@academy.edu / student123</p>
                <p><strong className="text-slate-800">Teacher:</strong> dr.meera.nair@academy.edu / teacher123</p>
                <p><strong className="text-slate-800">Admin:</strong> admin.vikram@academy.edu / admin123</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // AUTHENTICATED PORTAL SHELL
  // =========================================================
  const roleCfg = ROLE_CONFIG[user.role] || ROLE_CONFIG.student;
  const riskMeta = RISK_STYLES[prediction?.risk_level] || RISK_STYLES["On Track"];
  const scoreVal = prediction?.predicted_score ?? 0;
  const circumference = 314.16;
  const dashOffset = (circumference * (1 - scoreVal / 100)).toFixed(2);
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    { key: "predictor", label: "Predictor", Icon: SlidersHorizontal },
    { key: "batch", label: "Batch CSV", Icon: FileSpreadsheet },
    { key: "analytics", label: "Model Lab", Icon: BarChart3 },
    { key: "records", label: "Records", Icon: Database, count: filteredRecords.length },
    { key: "admin", label: "Admin", Icon: Shield },
    { key: "api", label: "API & Stack", Icon: Code2 },
  ].filter((item) => roleCfg.tabs.includes(item.key));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight sm:text-lg">Student Score Predictor</h1>
                <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 sm:inline-block">
                  ML Workbench
                </span>
              </div>
              <p className="text-xs text-slate-500">FastAPI + scikit-learn • SQLite • Role-Based Access</p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {navItems.map(({ key, label, Icon, count }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                    active
                      ? "bg-white font-semibold text-indigo-700 shadow-sm"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {typeof count === "number" && (
                    <span className="ml-0.5 rounded-full bg-slate-200 px-1.5 text-[11px] font-semibold text-slate-700">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <div className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white ${roleCfg.avatarBg}`}>
                {initials}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold leading-none">{user.name}</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                  {roleCfg.label}
                </p>
              </div>
            </div>
            <button
              onClick={handleQuickSwitch}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              Switch
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Role Banner */}
      <div className="border-b border-indigo-100 bg-indigo-50/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
          <p className="font-medium text-indigo-900">{roleCfg.banner}</p>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
            {roleCfg.badge}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* TAB 1: PREDICTOR */}
        {tab === "predictor" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Presets:</span>
                <button
                  onClick={() =>
                    setForm((f) => ({
                      ...f, student_id: "STU-RISK1", student_name: "Marcus Rivera", study_hours: 6.5,
                      attendance: 60, previous_score: 52, assignments_completed: 55, sleep_hours: 5.5,
                      practice_tests: 1, tutoring: "None", resources: "Limited", extracurricular: "Heavy",
                    }))
                  }
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  At-Risk Student
                </button>
                <button
                  onClick={() =>
                    setForm((f) => ({
                      ...f, student_id: "STU-AVG02", student_name: "Diya Nair", study_hours: 14.5,
                      attendance: 82, previous_score: 71, assignments_completed: 78, sleep_hours: 7.0,
                      practice_tests: 5, tutoring: "None", resources: "Standard", extracurricular: "Balanced",
                    }))
                  }
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                >
                  Average Performer
                </button>
                <button
                  onClick={() =>
                    setForm((f) => ({
                      ...f, student_id: "STU-TOP03", student_name: "Sophia Kim", study_hours: 26,
                      attendance: 96, previous_score: 91, assignments_completed: 96, sleep_hours: 8.0,
                      practice_tests: 11, tutoring: "Weekly", resources: "Full", extracurricular: "Balanced",
                    }))
                  }
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  High Achiever
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Active Model:</label>
                <select
                  value={form.model_type}
                  onChange={(e) => setForm((f) => ({ ...f, model_type: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="ridge">Ridge Regression (L2)</option>
                  <option value="linear">Linear Regression (OLS)</option>
                  <option value="random_forest">Random Forest</option>
                  <option value="gradient_boosting">Gradient Boosting</option>
                </select>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Student Profile &amp; Inputs</h2>
                  <button
                    onClick={() => setForm(DEFAULT_FORM)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Student Name</label>
                    <input
                      value={form.student_name}
                      onChange={(e) => setForm((f) => ({ ...f, student_name: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Student ID</label>
                    <input
                      value={form.student_id}
                      onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {[
                  ["study_hours", "Study Hours / Week", 0, 40, 0.5, "hrs"],
                  ["attendance", "Class Attendance", 40, 100, 1, "%"],
                  ["previous_score", "Previous Exam Score", 0, 100, 1, ""],
                  ["assignments_completed", "Assignment Completion", 0, 100, 1, "%"],
                  ["sleep_hours", "Sleep Hours / Night", 4, 10, 0.5, "hrs"],
                  ["practice_tests", "Practice Tests Taken", 0, 15, 1, ""],
                ].map(([key, label, min, max, step, unit]) => (
                  <div key={key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{label}</span>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
                        {form[key]} {unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={form[key]}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: Number(e.target.value) }))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                ))}

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["tutoring", "Tutoring", ["None", "Weekly", "Intensive"]],
                    ["resources", "Resources", ["Limited", "Standard", "Full"]],
                    ["extracurricular", "Extracurriculars", ["None", "Balanced", "Heavy"]],
                  ].map(([key, label, opts]) => (
                    <div key={key}>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">{label}</label>
                      <select
                        value={form[key]}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      >
                        {opts.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleSavePrediction}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Save className="h-4 w-4" /> Save Prediction to Records
                </button>
              </div>

              <div className="space-y-6 lg:col-span-7">
                {prediction && (
                  <>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
                        <div className="flex items-center gap-5">
                          <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
                            <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
                              <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                              <circle
                                cx="60"
                                cy="60"
                                r="50"
                                fill="none"
                                stroke={riskMeta.ring}
                                strokeWidth="10"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={dashOffset}
                                style={{ transition: "stroke-dashoffset 0.4s ease" }}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-3xl font-extrabold">{prediction.predicted_score}</span>
                              <span className="text-[11px] font-semibold uppercase text-slate-400">/ 100</span>
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Predicted Final Exam Score
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              <span className="rounded-lg bg-indigo-100 px-3 py-1 text-base font-extrabold text-indigo-700">
                                Grade {prediction.letter_grade}
                              </span>
                              <span className={`rounded-full px-3 py-1 text-xs font-bold ${riskMeta.badge}`}>
                                {prediction.risk_level}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-500">
                              95% CI: <strong className="text-slate-700">{prediction.confidence_low} – {prediction.confidence_high}</strong>
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              Active Model: {formatFeatureName(prediction.model_used)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-sm font-bold">Why This Score? (Feature Impact Breakdown)</h3>
                      <p className="mb-3 text-xs text-slate-500">Point contribution relative to cohort baseline</p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={prediction.contributions.map((c) => ({ ...c, label: formatFeatureName(c.feature) }))}
                            layout="vertical"
                            margin={{ left: 30, right: 20 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis type="number" />
                            <YAxis type="category" dataKey="label" width={120} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar dataKey="impact" radius={[0, 6, 6, 0]}>
                              {prediction.contributions.map((c, idx) => (
                                <Cell key={idx} fill={c.impact >= 0 ? "#10b981" : "#f43f5e"} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold">
                          <Sparkles className="h-4 w-4 text-emerald-600" />
                          Personalized Study Recommendations
                        </h3>
                      </div>
                      <div className="space-y-2">
                        {prediction.recommendations.map((rec, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700"
                          >
                            {rec}
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BATCH CSV */}
        {tab === "batch" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">Batch CSV Score Prediction</h2>
                  <p className="text-xs text-slate-500">Upload a roster CSV to score every student at once.</p>
                </div>
                <button
                  onClick={handleLoadSampleBatch}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="h-4 w-4" /> Load Sample Batch (8 Students)
                </button>
              </div>
              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center hover:border-indigo-400">
                <UploadCloud className="h-8 w-8 text-indigo-500" />
                <p className="mt-2 text-sm font-semibold">Click to upload a CSV file</p>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCsvFile(f);
                  }}
                />
              </label>
            </div>

            {batchRes && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">
                    Scored {batchRes.count} students • Average: {batchRes.average_score} • At Risk: {batchRes.at_risk_count}
                  </p>
                  <input
                    value={batchSearch}
                    onChange={(e) => setBatchSearch(e.target.value)}
                    placeholder="Search student..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-2.5">Student</th>
                        <th className="p-2.5">Predicted</th>
                        <th className="p-2.5">Grade</th>
                        <th className="p-2.5">Risk Band</th>
                        <th className="p-2.5">Top Recommendation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBatch.map((r, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-2.5">
                            <p className="font-semibold">{r.student_name}</p>
                            <p className="text-[11px] text-slate-400">{r.student_id}</p>
                          </td>
                          <td className="p-2.5 font-bold text-indigo-700">{r.predicted_score}</td>
                          <td className="p-2.5 font-semibold">{r.letter_grade}</td>
                          <td className="p-2.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${(RISK_STYLES[r.risk_level] || RISK_STYLES["On Track"]).badge}`}>
                              {r.risk_level}
                            </span>
                          </td>
                          <td className="p-2.5 text-xs text-slate-600">{r.top_recommendation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MODEL LAB */}
        {tab === "analytics" && metrics && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-bold">ML Model Lab &amp; Validation Metrics</h2>
                <p className="text-xs text-slate-500">Trained on {metrics.training_samples} student records (80/20 holdout split)</p>
              </div>
              {user.role === "admin" && (
                <button
                  onClick={handleRetrain}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <RefreshCw className="h-4 w-4" /> Retrain Models
                </button>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              {Object.entries(metrics.models).map(([name, m]) => (
                <div
                  key={name}
                  className={`rounded-2xl border p-4 shadow-sm ${
                    form.model_type === name ? "border-indigo-500 bg-indigo-50/40" : "border-slate-200 bg-white"
                  }`}
                >
                  <p className="text-sm font-bold">{formatFeatureName(name)}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white p-2 border">
                      <p className="text-[10px] font-semibold text-slate-400">R²</p>
                      <p className="text-sm font-extrabold text-indigo-700">{m.r2}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border">
                      <p className="text-[10px] font-semibold text-slate-400">RMSE</p>
                      <p className="text-sm font-extrabold">{m.rmse}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border">
                      <p className="text-[10px] font-semibold text-slate-400">MAE</p>
                      <p className="text-sm font-extrabold">{m.mae}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold">Global Feature Importance (%)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.feature_importance.map((f) => ({ ...f, label: formatFeatureName(f.feature) }))}
                    layout="vertical"
                    margin={{ left: 30, right: 20 }}
                  >
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="impact" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RECORDS */}
        {tab === "records" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Saved Student Records</h2>
                <p className="text-xs text-slate-500">
                  {user.role === "student" ? "Your personal saved forecasts." : "Log actual exam scores to support retraining."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="Filter by name or ID..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="ALL">All Risk Bands</option>
                  <option value="High Achieving">High Achieving</option>
                  <option value="On Track">On Track</option>
                  <option value="Needs Support">Needs Support</option>
                  <option value="At Risk">At Risk</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Predicted</th>
                    <th className="p-2.5">Actual</th>
                    <th className="p-2.5">Risk Band</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-xs text-slate-400">
                        No records saved yet. Run a prediction and click Save Prediction to Records.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="p-2.5">
                          <p className="font-semibold">{r.student_name}</p>
                          <p className="text-[11px] text-slate-400">{r.student_id}</p>
                        </td>
                        <td className="p-2.5 font-bold text-indigo-700">
                          {r.predicted_score} <span className="text-xs font-normal text-slate-400">({r.letter_grade})</span>
                        </td>
                        <td className="p-2.5 text-xs">
                          {r.actual_score !== null && r.actual_score !== undefined ? (
                            <span className="font-bold">{r.actual_score}</span>
                          ) : (
                            <button
                              onClick={() => {
                                setModalRec(r);
                                setModalScore(String(r.predicted_score));
                              }}
                              className="font-semibold text-indigo-600 hover:underline"
                            >
                              + Log Score
                            </button>
                          )}
                        </td>
                        <td className="p-2.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${(RISK_STYLES[r.risk_level] || RISK_STYLES["On Track"]).badge}`}>
                            {r.risk_level}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              onClick={() => {
                                setForm({
                                  student_id: r.student_id,
                                  student_name: r.student_name,
                                  study_hours: r.study_hours,
                                  attendance: r.attendance,
                                  previous_score: r.previous_score,
                                  assignments_completed: r.assignments_completed,
                                  sleep_hours: r.sleep_hours,
                                  practice_tests: r.practice_tests,
                                  tutoring: r.tutoring,
                                  resources: r.resources,
                                  extracurricular: r.extracurricular,
                                  model_type: r.model_used || "ridge",
                                });
                                setTab("predictor");
                              }}
                              className="rounded-lg border px-2 py-1 text-xs font-semibold hover:border-indigo-400"
                            >
                              Simulate
                            </button>
                            <button
                              onClick={() => handleDeleteRecord(r.id)}
                              className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: ADMIN CONSOLE */}
        {tab === "admin" && user.role === "admin" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Registered Accounts</p>
                <p className="mt-1 text-2xl font-extrabold">{portalUsers.length}</p>
              </div>
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Active Faculty</p>
                <p className="mt-1 text-2xl font-extrabold text-indigo-600">
                  {portalUsers.filter((u) => u.role === "teacher" && u.active).length}
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Saved Predictions</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-600">{records.length}</p>
              </div>
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Audit Events</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-600">{auditLogs.length}</p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm lg:col-span-7">
                <h2 className="text-base font-bold">User &amp; Role Management</h2>
                <form onSubmit={handleAddUser} className="grid gap-2 rounded-xl border bg-slate-50 p-3 sm:grid-cols-4">
                  <input
                    required
                    placeholder="Full Name"
                    value={newUser.name}
                    onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))}
                    className="rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    required
                    type="email"
                    placeholder="email@academy.edu"
                    value={newUser.email}
                    onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                    className="rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value }))}
                    className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Administrator</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                    + Add User
                  </button>
                </form>

                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="p-2.5">User</th>
                      <th className="p-2.5">Role</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {portalUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="p-2.5">
                          <p className="font-semibold">{u.name}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </td>
                        <td className="p-2.5 uppercase font-bold text-indigo-700">{u.role}</td>
                        <td className="p-2.5">
                          <span className={u.active ? "font-semibold text-emerald-600" : "font-semibold text-rose-600"}>
                            {u.active ? "Active" : "Suspended"}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            onClick={() => handleToggleUser(u.id)}
                            className="rounded-lg border px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
                          >
                            {u.active ? "Suspend" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm lg:col-span-5">
                <h2 className="text-base font-bold">System Audit Log</h2>
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {auditLogs.map((a, i) => (
                    <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span className="font-bold uppercase text-slate-600">{a.actor} ({a.role})</span>
                        <span>{a.time}</span>
                      </div>
                      <p className="mt-0.5 text-slate-700">{a.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: API & STACK */}
        {tab === "api" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border bg-white p-6 shadow-sm lg:col-span-7">
              <h2 className="text-lg font-bold">Full-Stack Endpoints (FastAPI)</h2>
              {[
                ["POST", "/api/auth/login", "Issue signed bearer token for Student/Teacher/Admin"],
                ["POST", "/api/predict", "Single student score + explainability"],
                ["POST", "/api/predict/batch", "Bulk CSV upload & scoring"],
                ["GET / POST", "/api/students", "SQLite CRUD for student records"],
                ["PATCH / DEL", "/api/students/{id}", "Log actual score or remove record"],
                ["GET / POST", "/api/admin/users", "Admin user provisioning & status toggle"],
                ["GET / POST", "/api/model/metrics & /retrain", "Evaluate & retrain scikit-learn models"],
              ].map(([method, path, desc]) => (
                <div key={path} className="flex items-center justify-between rounded-xl border bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="mr-2 rounded bg-indigo-100 px-2 py-0.5 font-mono font-bold text-indigo-800">{method}</span>
                    <span className="font-mono font-semibold">{path}</span>
                  </div>
                  <span className="text-slate-500">{desc}</span>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-2xl bg-slate-900 p-5 text-slate-100 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Live API Payload Inspector</h3>
                <button
                  onClick={copyPayload}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold hover:bg-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy JSON
                </button>
              </div>
              <pre className="max-h-80 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                {JSON.stringify({ request: { endpoint: "POST /api/predict", body: form }, response: prediction }, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </main>

      {/* Actual Score Modal */}
      {modalRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold">Record Actual Exam Score</h3>
            <p className="mt-1 text-xs text-slate-500">
              {modalRec.student_name} ({modalRec.student_id}) — Predicted: {modalRec.predicted_score}
            </p>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={modalScore}
              onChange={(e) => setModalScore(e.target.value)}
              className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setModalRec(null)} className="rounded-lg border px-3.5 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button
                onClick={handleConfirmActualScore}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Score
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg ${
              toast.type === "success"
                ? "bg-emerald-600 text-white"
                : toast.type === "error"
                ? "bg-rose-600 text-white"
                : "bg-slate-900 text-white"
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
