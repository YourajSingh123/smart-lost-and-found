import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  Clock,
  X,
  Package,
  Sparkles,
  ImagePlus,
  ShieldQuestion,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { API_BASE, authFetch, imageSrc } from "../api";
import { typeStyle, statusStyle, formatDate, userIdFromToken } from "../ui";
import ClaimModal from "../components/ClaimModal";

const emptyForm = {
  type: "LOST",
  title: "",
  category: "",
  color: "",
  brand: "",
  location: "",
  description: "",
  verificationQuestion: "",
  verificationAnswer: "",
};

const TABS = ["ALL", "LOST", "FOUND"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const baseInput =
  "w-full rounded-xl border bg-white px-4 py-2.5 text-sm outline-none transition focus:ring-4";
const okInput = "border-slate-200 focus:border-indigo-500 focus:ring-indigo-100";
const badInput = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

export default function Home() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formError, setFormError] = useState("");
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [claimItem, setClaimItem] = useState(null);
  const [toast, setToast] = useState("");

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const myId = user ? userIdFromToken(user.token) : null;

  const loadItems = async () => {
    try {
      const res = await fetch(`${API_BASE}/items`);
      setItems(await res.json());
    } catch (err) {
      console.error("Could not load items:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  // Navbar "Report Item" button sends us here with openForm state
  useEffect(() => {
    if (location.state?.openForm) setShowForm(true);
  }, [location.state]);

  const showToast = (text) => {
    setToast(text);
    setTimeout(() => setToast(""), 4000);
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const isEmpty = (name) => !form[name].trim();
  const fieldClass = (name) =>
    `${baseInput} ${triedSubmit && isEmpty(name) ? badInput : okInput}`;

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setFormError("Please choose a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFormError("Image is too large. Maximum size is 5 MB.");
      return;
    }
    setFormError("");
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setPreview(null);
  };

  const closeForm = () => {
    setShowForm(false);
    setFormError("");
    setTriedSubmit(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!user) return navigate("/login");
    setTriedSubmit(true);

    // Every field is required
    if (!imageFile) {
      setFormError("Please add a photo of the item.");
      return;
    }
    const required = [
      ["title", "Item name"],
      ["category", "Category"],
      ["color", "Color"],
      ["brand", "Brand (write No brand if none)"],
      ["location", "Location"],
      ["description", "Description"],
    ];
    if (form.type === "FOUND") {
      required.push(
        ["verificationQuestion", "Hidden question"],
        ["verificationAnswer", "Answer to the hidden question"]
      );
    }
    const missing = required.find(([key]) => isEmpty(key));
    if (missing) {
      setFormError(`Please fill in: ${missing[1]}.`);
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", imageFile);
      const up = await authFetch("/uploads", user, { method: "POST", body: fd });
      if (up.status === 401 || up.status === 403) {
        logout();
        navigate("/login");
        return;
      }
      if (!up.ok) {
        setFormError("Could not upload the photo. Use a JPG, PNG or WEBP under 5 MB.");
        return;
      }
      const imageUrl = (await up.json()).url;

      const res = await authFetch("/items", user, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          imageUrl,
          eventTime: new Date().toISOString().slice(0, 19),
        }),
      });

      if (res.status === 401 || res.status === 403) {
        logout();
        navigate("/login");
        return;
      }
      if (!res.ok) {
        const text = await res.text();
        setFormError(
          text && !text.startsWith("{") ? text : "Could not submit the report. Try again."
        );
        return;
      }

      setForm(emptyForm);
      removeImage();
      setTriedSubmit(false);
      setShowForm(false);
      loadItems();
      showToast("Report submitted.");
    } catch {
      setFormError("Cannot reach the server. Is the backend running?");
    } finally {
      setSubmitting(false);
    }
  };

  const visibleItems = useMemo(() => {
    return items
      .filter((item) => {
        const matchType = filter === "ALL" || item.type === filter;
        const text =
          `${item.title} ${item.category} ${item.color} ${item.brand} ${item.location}`.toLowerCase();
        return matchType && text.includes(search.toLowerCase());
      })
      .sort((a, b) => b.id - a.id);
  }, [items, filter, search]);

  const lostCount = items.filter((i) => i.type === "LOST").length;
  const foundCount = items.filter((i) => i.type === "FOUND").length;

  return (
    <>
      {/* Hero */}
      <header className="bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center sm:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            <Sparkles size={14} /> Smart matching for your community
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Lost something? Found something?
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-indigo-100">
            Report it in seconds. We help you get it back to the right person.
          </p>

          <div className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-2 shadow-xl">
            <Search className="ml-3 shrink-0 text-slate-400" size={20} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by item, color, brand or location..."
              className="w-full bg-transparent px-2 py-2 text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="mt-8 flex justify-center gap-8 text-sm">
            <div>
              <div className="text-2xl font-bold">{lostCount}</div>
              <div className="text-indigo-100">Lost reports</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{foundCount}</div>
              <div className="text-indigo-100">Found reports</div>
            </div>
          </div>
        </div>
      </header>

      {/* Listing */}
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Recent reports</h2>
          <div className="flex rounded-xl bg-slate-200/70 p-1">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${filter === t
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                {t === "ALL" ? "All" : t === "LOST" ? "Lost" : "Found"}
              </button>
            ))}
          </div>
        </div>

        {loading && <p className="text-slate-500">Loading...</p>}

        {!loading && visibleItems.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <Package className="mx-auto text-slate-300" size={40} />
            <p className="mt-3 font-medium text-slate-600">No items found</p>
            <p className="text-sm text-slate-400">
              Try a different search or report a new item.
            </p>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative grid h-44 place-items-center overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
                {item.imageUrl ? (
                  <img
                    src={imageSrc(item.imageUrl)}
                    alt={item.title}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <Package className="text-slate-400" size={44} />
                )}
                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${typeStyle[item.type] || ""}`}
                >
                  {item.type}
                </span>
                <span
                  className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${statusStyle[item.status] || "bg-slate-100 text-slate-600"}`}
                >
                  {item.status}
                </span>
              </div>

              <div className="p-4">
                <h3 className="font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {[item.category, item.color, item.brand].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin size={14} /> {item.location || "Unknown"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> {formatDate(item.eventTime)}
                  </span>
                </div>

                {item.type === "FOUND" && item.status === "OPEN" &&
                  (myId != null && item.reporterId === myId ? (
                    <p className="mt-4 rounded-xl bg-slate-100 py-2 text-center text-xs font-semibold text-slate-500">
                      Your report · you cannot claim it
                    </p>
                  ) : (
                    <button
                      onClick={() => (user ? setClaimItem(item) : navigate("/login"))}
                      className="mt-4 w-full rounded-xl bg-indigo-50 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      This is mine · Claim
                    </button>
                  ))}
              </div>
            </article>
          ))}
        </div>
      </main>

      {/* Report modal */}
      {showForm && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-bold">Report an item</h2>
              <button
                onClick={closeForm}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              All fields marked <span className="font-bold text-rose-500">*</span> are required.
            </p>

            <form onSubmit={handleSubmit} noValidate className="grid gap-3">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                {["LOST", "FOUND"].map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setForm({ ...form, type: t })}
                    className={`rounded-lg py-2 text-sm font-semibold transition ${form.type === t
                        ? t === "LOST"
                          ? "bg-rose-500 text-white shadow"
                          : "bg-emerald-500 text-white shadow"
                        : "text-slate-500"
                      }`}
                  >
                    I {t === "LOST" ? "lost" : "found"} something
                  </button>
                ))}
              </div>

              {/* Photo upload (required) */}
              {preview ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200">
                  <img src={preview} alt="Preview" className="h-44 w-full object-cover" />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1.5 text-white transition hover:bg-slate-900"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed py-6 text-sm transition ${triedSubmit
                      ? "border-rose-400 bg-rose-50/60 text-rose-600"
                      : "border-slate-300 bg-slate-50 text-slate-500 hover:border-indigo-400 hover:bg-indigo-50/50"
                    }`}
                >
                  <ImagePlus size={26} className={triedSubmit ? "text-rose-400" : "text-slate-400"} />
                  <span className="font-medium">
                    Add a photo <span className="font-bold text-rose-500">*</span>
                  </span>
                  <span className="text-xs">JPG, PNG or WEBP, up to 5 MB</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFile}
                    className="hidden"
                  />
                </label>
              )}

              <input
                name="title"
                placeholder="Item name *"
                value={form.title}
                onChange={handleChange}
                required
                className={fieldClass("title")}
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  name="category"
                  placeholder="Category *"
                  value={form.category}
                  onChange={handleChange}
                  required
                  className={fieldClass("category")}
                />
                <input
                  name="color"
                  placeholder="Color *"
                  value={form.color}
                  onChange={handleChange}
                  required
                  className={fieldClass("color")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  name="brand"
                  placeholder="Brand * (or No brand)"
                  value={form.brand}
                  onChange={handleChange}
                  required
                  className={fieldClass("brand")}
                />
                <input
                  name="location"
                  placeholder="Location *"
                  value={form.location}
                  onChange={handleChange}
                  required
                  className={fieldClass("location")}
                />
              </div>
              <textarea
                name="description"
                placeholder="Description * (marks, stickers, details). Do not write the secret detail here."
                rows={3}
                value={form.description}
                onChange={handleChange}
                required
                className={fieldClass("description")}
              />

              {/* Hidden verification question: required for FOUND items */}
              {form.type === "FOUND" && (
                <div className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <ShieldQuestion size={17} /> Hidden verification question
                  </div>
                  <p className="text-xs text-emerald-700">
                    Ask something only the real owner would know (a sticker, a contact in the
                    phone, an item inside the bag). It is never shown publicly. The owner must
                    answer it to claim this item.
                  </p>
                  <input
                    name="verificationQuestion"
                    placeholder="Question * e.g. What sticker is on the cap?"
                    value={form.verificationQuestion}
                    onChange={handleChange}
                    required
                    maxLength={300}
                    className={fieldClass("verificationQuestion")}
                  />
                  <input
                    name="verificationAnswer"
                    placeholder="Correct answer * e.g. red star"
                    value={form.verificationAnswer}
                    onChange={handleChange}
                    required
                    maxLength={300}
                    className={fieldClass("verificationAnswer")}
                  />
                </div>
              )}

              {formError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 rounded-xl bg-indigo-600 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit report"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Claim modal */}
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
            showToast("Claim submitted! An admin will review it.");
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </>
  );
}