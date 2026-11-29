import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Package, MapPin, Clock, Sparkles, ChevronDown } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { authFetch, imageSrc } from "../api";
import { typeStyle, statusStyle, formatDate } from "../ui";
import ClaimModal from "../components/ClaimModal";

function scoreStyle(score) {
  if (score >= 70) return "bg-emerald-100 text-emerald-700";
  if (score >= 55) return "bg-amber-100 text-amber-700";
  return "bg-slate-100 text-slate-600";
}

export default function MyActivity() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("reports");
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  const [expanded, setExpanded] = useState(null);
  const [matches, setMatches] = useState({});

  const [claimItem, setClaimItem] = useState(null);
  const [toast, setToast] = useState("");

  const loadAll = async () => {
    try {
      const [r, c] = await Promise.all([
        authFetch("/my/items", user),
        authFetch("/claims/mine", user),
      ]);
      if ([r.status, c.status].some((s) => s === 401 || s === 403)) {
        logout();
        navigate("/login");
        return;
      }
      setReports(await r.json());
      setClaims(await c.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    loadAll();
  }, [user]);

  const toggleMatches = async (item) => {
    if (expanded === item.id) {
      setExpanded(null);
      return;
    }
    setExpanded(item.id);
    if (matches[item.id]) return;

    setMatches((m) => ({ ...m, [item.id]: { loading: true, list: [] } }));
    try {
      const res = await authFetch(`/my/items/${item.id}/matches`, user);
      if (res.status === 401 || res.status === 403) {
        logout();
        navigate("/login");
        return;
      }
      const list = res.ok ? await res.json() : [];
      setMatches((m) => ({ ...m, [item.id]: { loading: false, list } }));
    } catch {
      setMatches((m) => ({ ...m, [item.id]: { loading: false, list: [], error: true } }));
    }
  };

  const tabs = [
    { key: "reports", label: `My Reports (${reports.length})` },
    { key: "claims", label: `My Claims (${claims.length})` },
  ];

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="text-2xl font-bold">My Activity</h1>
      <p className="mt-1 text-sm text-slate-500">
        Everything you reported and claimed, plus smart matches for your open reports.
      </p>

      <div className="mt-6 inline-flex rounded-xl bg-slate-200/70 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === t.key
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p className="mt-6 text-slate-500">Loading...</p>}

      {/* Reports */}
      {!loading && tab === "reports" && (
        <div className="mt-6 grid gap-3">
          {reports.length === 0 && <Empty text="You have not reported anything yet." />}

          {reports.map((item) => {
            const m = matches[item.id];
            const isOpen = expanded === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                    {item.imageUrl ? (
                      <img
                        src={imageSrc(item.imageUrl)}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="text-slate-400" size={22} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${typeStyle[item.type] || ""}`}
                      >
                        {item.type}
                      </span>
                      <h3 className="truncate font-semibold text-slate-900">{item.title}</h3>
                    </div>
                    <div className="mt-1.5 flex items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin size={13} /> {item.location || "Unknown"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={13} /> {formatDate(item.eventTime)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[item.status] || ""}`}
                  >
                    {item.status}
                  </span>
                </div>

                {item.status === "OPEN" && (
                  <button
                    onClick={() => toggleMatches(item)}
                    className="mt-3 flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <Sparkles size={15} />
                    {isOpen ? "Hide matches" : "View matches"}
                    <ChevronDown
                      size={15}
                      className={`transition ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                )}

                {isOpen && (
                  <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3">
                    {(!m || m.loading) && (
                      <p className="text-sm text-slate-500">Finding matches...</p>
                    )}
                    {m && m.error && (
                      <p className="text-sm text-rose-600">Could not load matches.</p>
                    )}
                    {m && !m.loading && !m.error && m.list.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No matches yet. We will show them here as new reports come in.
                      </p>
                    )}

                    {m &&
                      m.list.map(({ item: match, score, reasons }) => (
                        <div
                          key={match.id}
                          className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"
                        >
                          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-200">
                            {match.imageUrl ? (
                              <img
                                src={imageSrc(match.imageUrl)}
                                alt={match.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="text-slate-400" size={20} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreStyle(score)}`}
                              >
                                {score}% match
                              </span>
                              <span className="truncate text-sm font-semibold text-slate-900">
                                {match.title}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {[match.category, match.color, match.brand]
                                .filter(Boolean)
                                .join(" · ")}
                              {match.location ? ` · ${match.location}` : ""}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {reasons.map((r) => (
                                <span
                                  key={r}
                                  className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>

                            {match.type === "FOUND" ? (
                              <button
                                onClick={() => setClaimItem(match)}
                                className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                              >
                                This is mine · Claim
                              </button>
                            ) : (
                              <p className="mt-2 text-xs text-slate-500">
                                Someone may be looking for the item you found.
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Claims */}
      {!loading && tab === "claims" && (
        <div className="mt-6 grid gap-3">
          {claims.length === 0 && <Empty text="You have not claimed anything yet." />}
          {claims.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-semibold text-slate-900">{c.itemTitle}</h3>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[c.status] || ""}`}
                >
                  {c.status}
                </span>
              </div>
              {c.message && (
                <p className="mt-2 text-sm text-slate-600">Your note: {c.message}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {claimItem && (
        <ClaimModal
          item={claimItem}
          user={user}
          onClose={() => setClaimItem(null)}
          onAuthError={() => {
            logout();
            navigate("/login");
          }}
          onDone={() => {
            setClaimItem(null);
            setToast("Claim submitted! An admin will review it.");
            setTimeout(() => setToast(""), 4000);
            loadAll();
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </main>
  );
}

function Empty({ text }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
      <Package className="mx-auto text-slate-300" size={36} />
      <p className="mt-3 text-sm text-slate-500">{text}</p>
    </div>
  );
}