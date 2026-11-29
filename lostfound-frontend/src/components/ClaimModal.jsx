import { useEffect, useState } from "react";
import { X, ShieldQuestion, MapPin, Clock } from "lucide-react";
import { authFetch } from "../api";
import { formatDate } from "../ui";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100";

async function readError(res) {
  const text = await res.text();
  return text && !text.startsWith("{") ? text : "Something went wrong. Try again.";
}

export default function ClaimModal({ item, user, onClose, onDone, onAuthError }) {
  const [question, setQuestion] = useState(undefined); // undefined = loading, null = none
  const [form, setForm] = useState({ category: "", color: "", brand: "", message: "" });
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await authFetch(`/claims/items/${item.id}/question`, user);
        if (res.status === 401 || res.status === 403) {
          onAuthError();
          return;
        }
        if (!res.ok) {
          if (!cancelled) {
            setError(await readError(res));
            setQuestion(null);
          }
          return;
        }
        const data = await res.json();
        if (!cancelled) setQuestion(data.question ?? null);
      } catch {
        if (!cancelled) {
          setError("Cannot reach the server.");
          setQuestion(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.id]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await authFetch("/claims", user, {
        method: "POST",
        body: JSON.stringify({ itemId: item.id, ...form, answer }),
      });
      if (res.status === 401 || res.status === 403) {
        onAuthError();
        return;
      }
      if (!res.ok) {
        setError(await readError(res));
        return;
      }
      onDone();
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Claim this item</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* What the claimer is allowed to see */}
        <div className="mb-4 rounded-xl bg-slate-50 p-3">
          <p className="font-semibold text-slate-900">{item.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <MapPin size={13} /> Found at: {item.location || "Unknown"}
            </span>
            <span className="flex items-center gap-1">
              <Clock size={13} /> Reported on: {formatDate(item.eventTime)}
            </span>
          </div>
        </div>

        <p className="mb-3 text-xs text-slate-500">
          Other details of this item are hidden on purpose. Fill them in from your own memory.
          Wrong details lower your match score.
        </p>

        {question === undefined ? (
          <p className="text-sm text-slate-500">Loading...</p>
        ) : (
          <form onSubmit={submit} className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <input
                name="category"
                placeholder="Category *"
                value={form.category}
                onChange={handleChange}
                required
                maxLength={50}
                className={inputClass}
              />
              <input
                name="color"
                placeholder="Color *"
                value={form.color}
                onChange={handleChange}
                required
                maxLength={30}
                className={inputClass}
              />
            </div>
            <input
              name="brand"
              placeholder="Brand * (write No brand if none)"
              value={form.brand}
              onChange={handleChange}
              required
              maxLength={50}
              className={inputClass}
            />
            <textarea
              name="message"
              rows={3}
              placeholder="Describe it: marks, stickers, scratches, what was inside... *"
              value={form.message}
              onChange={handleChange}
              required
              maxLength={1000}
              className={inputClass}
            />

            {/* Verification question comes last */}
            {question && (
              <div className="grid gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  <ShieldQuestion size={15} /> Final step: verification question
                </div>
                <p className="text-sm font-medium text-slate-800">{question}</p>
                <input
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Your answer *"
                  required
                  maxLength={300}
                  className={inputClass}
                />
              </div>
            )}

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-indigo-600 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? "Submitting..." : "Submit claim"}
            </button>
          </form>
        )}

        {question === null && error && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}
      </div>
    </div>
  );
}