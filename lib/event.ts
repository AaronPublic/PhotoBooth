export type EventInfo = {
  id: string;
  name: string;
  event_date: string | null;
  layout_ids: string[];
  couple_names: string;
  hashtag: string;
  /** the one strip design chosen by the family; missing until migration 007 has run */
  frame_id?: string;
  /** welcome page content; missing until migration 008 has run */
  landing?: unknown;
};

export const coupleOf = (e: Pick<EventInfo, "name" | "couple_names">) => e.couple_names || e.name;

export function formatDate(d: string | null) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
export const shortDate = (d: string | null) => (d ? d.split("-").reverse().join(".") : "");
