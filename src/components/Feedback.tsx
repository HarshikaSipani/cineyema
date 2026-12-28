import { useState } from "react";
import { X } from "lucide-react";
import type { FeedbackTag } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

const TAG_OPTIONS: Array<{ id: FeedbackTag; label: string }> = [
  { id: "cold", label: "Too cold (AC)" },
  { id: "loud", label: "Too loud" },
  { id: "blocked_view", label: "Blocked view" },
  { id: "broken_seat", label: "Broken seat" },
];

export function Feedback() {
  const seatId = useStore((s) => s.feedbackModalSeatId);
  const openFeedbackModal = useStore((s) => s.openFeedbackModal);
  const submitFeedback = useStore((s) => s.submitFeedback);

  const [stars, setStars] = useState<number>(5);
  const [tags, setTags] = useState<FeedbackTag[]>([]);
  const [saving, setSaving] = useState(false);

  if (!seatId) return null;

  const toggleTag = (t: FeedbackTag) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await submitFeedback(seatId, stars, tags);
    setSaving(false);
    setTags([]);
    setStars(5);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
    >
      <div className="w-full max-w-md bg-[#18101c] border border-[#4c2e40] rounded-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="feedback-title" className="text-lg font-bold text-[#faf3ec]">
            Rate seat {seatId}
          </h2>
          <button
            type="button"
            onClick={() => openFeedbackModal(null)}
            aria-label="Close rating dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#2a1c30] inline-flex items-center justify-center text-[#e5d4c8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[#d9a882]">
              Overall seat rating (1 to 5 stars)
            </legend>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <label
                  key={n}
                  className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center text-sm font-semibold cursor-pointer transition-colors ${
                    stars === n
                      ? "bg-[#f5b942] text-[#140d0f] border-[#fde68a]"
                      : "bg-[#221726] text-[#faf3ec] border-[#3f2a3c] hover:bg-[#2e2034]"
                  }`}
                >
                  <input
                    type="radio"
                    name="seat-stars"
                    value={n}
                    checked={stars === n}
                    onChange={() => setStars(n)}
                    className="sr-only"
                  />
                  <span>{n} ★</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[#d9a882]">
              Report any issues (optional)
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {TAG_OPTIONS.map((t) => {
                const checked = tags.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2 text-sm cursor-pointer ${
                      checked
                        ? "bg-[#3d1c28] border-[#d45670] text-white"
                        : "bg-[#201624] border-[#382534] text-[#e5d4c8]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTag(t.id)}
                      className="accent-[#f5b942] w-4 h-4"
                    />
                    {t.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] flex-1 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save rating"}
            </button>
            <button
              type="button"
              onClick={() => openFeedbackModal(null)}
              className="min-h-[44px] px-4 rounded-xl bg-[#25192a] border border-[#47304f] text-sm text-[#e5d4c8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
