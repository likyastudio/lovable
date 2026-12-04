import { useEffect, useMemo, useState } from "react";
import { X, Instagram, Search, SkipForward } from "lucide-react";
import type { Lead } from "../types";
import { buildMessageForTemplate, extractInstagramHandle } from "../lib/phone";

const DAILY_GOAL = 10;
const COOLDOWN = 30;

interface Props {
  leads: Lead[];
  todayCount: number;
  onUpdate: (id: string, patch: Partial<Lead>) => void;
  onSent: () => void;
  onClose: () => void;
}

const score = (l: Lead) => (l.google_rating || 0) * Math.log10((l.reviews_count || 0) + 10);

export function IgQueueModal({ leads, todayCount, onUpdate, onSent, onClose }: Props) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [cool, setCool] = useState(0);
  const [handle, setHandle] = useState("");

  const queue = useMemo(
    () =>
      leads
        .filter((l) => (l.status === "Yeni" || l.status === "Görsel Hazır") && !skipped.includes(l.id))
        .sort((a, b) => Number(!!b.instagram) - Number(!!a.instagram) || score(b) - score(a)),
    [leads, skipped]
  );
  const current = queue[0];
  const done = todayCount >= DAILY_GOAL;

  useEffect(() => {
    if (cool <= 0) return;
    const t = setTimeout(() => setCool((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);

  useEffect(() => setHandle(current?.instagram || ""), [current?.id]);

  const clean = extractInstagramHandle(handle);

  async function send() {
    if (!current || !clean) return;
    const msg = buildMessageForTemplate(current, "instagram_dm");
    try {
      await navigator.clipboard.writeText(msg);
    } catch {
      /* ignore */
    }
    window.open(`https://ig.me/m/${encodeURIComponent(clean)}`, "_blank", "noopener,noreferrer");
    onUpdate(current.id, { instagram: clean, custom_message: msg, status: "Mesaj Atıldı" });
    onSent();
    setCool(COOLDOWN);
  }

  function findOnGoogle() {
    if (!current) return;
    const q = encodeURIComponent(`site:instagram.com "${current.business_name}" ${current.district || "Antalya"}`);
    window.open(`https://www.google.com/search?q=${q}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-pink-300 flex items-center gap-2">
            <Instagram size={18} /> Günlük IG DM Kuyruğu
          </h2>
          <button onClick={onClose} aria-label="Kapat" className="text-zinc-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs text-zinc-400 mb-1">
            <span>Bugün</span>
            <span className="font-mono-num">
              {Math.min(todayCount, DAILY_GOAL)} / {DAILY_GOAL}
            </span>
          </div>
          <div className="h-2 rounded bg-zinc-800 overflow-hidden">
            <div className="h-full bg-pink-500" style={{ width: `${Math.min(100, (todayCount / DAILY_GOAL) * 100)}%` }} />
          </div>
        </div>

        {done ? (
          <p className="text-emerald-300 text-sm">Bugünkü 10 DM tamam. Yarın devam edelim.</p>
        ) : !current ? (
          <p className="text-zinc-400 text-sm">Sırada işletme kalmadı. Yeni tarama yapın.</p>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="text-lg font-semibold">{current.business_name}</div>
              <div className="text-xs text-zinc-400">
                {current.category} · {current.district} · ★ {current.google_rating ?? "-"} ({current.reviews_count})
              </div>
            </div>
            <div className="flex gap-2">
              <input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@instagram_kullanici_adi"
                className="flex-1 rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-sm"
              />
              <button onClick={findOnGoogle} className="rounded-lg border border-zinc-700 px-3 text-sm flex items-center gap-1">
                <Search size={14} /> Bul
              </button>
            </div>
            <p className="text-xs text-zinc-500 whitespace-pre-line rounded-lg bg-zinc-900 p-3">
              {buildMessageForTemplate(current, "instagram_dm")}
            </p>
            <div className="flex gap-2">
              <button
                onClick={send}
                disabled={!clean || cool > 0}
                className="flex-1 rounded-lg bg-pink-600 disabled:opacity-40 py-2 text-sm font-semibold"
              >
                {cool > 0 ? `Bekle ${cool}s` : "Mesajı Kopyala & DM Aç"}
              </button>
              <button
                onClick={() => setSkipped((s) => [...s, current.id])}
                className="rounded-lg border border-zinc-700 px-3 flex items-center gap-1 text-sm"
              >
                <SkipForward size={14} /> Atla
              </button>
            </div>
            <p className="text-[11px] text-zinc-500">DM kutusuna yapıştırıp gönderin. Ardından 30 sn beklenir, sıradaki işletme otomatik gelir.</p>
          </div>
        )}
      </div>
    </div>
  );
}
