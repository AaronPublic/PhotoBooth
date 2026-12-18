export type Frame = {
  id: string;
  name: string;
  bg: string;
  ink: string;
  sub: string;
  /** photo border colour */
  edge: string;
  decor: "gold" | "botanical" | "night" | "dove" | "cross" | "none";
  /** custom background uploaded by the family */
  imageUrl?: string;
};

export const FRAMES: Frame[] = [
  // ids are saved with each photo, so existing ones stay even where the look changed
  { id: "gold", name: "Blessed Gold", bg: "#FFFEFC", ink: "#24303D", sub: "#7A5C22", edge: "#FFFFFF", decor: "gold" },
  { id: "dove", name: "Little Dove", bg: "#E5EFF7", ink: "#24303D", sub: "#3D6287", edge: "#FFFFFF", decor: "dove" },
  { id: "blush", name: "Blush Blessing", bg: "#FAEDEE", ink: "#24303D", sub: "#8A4F5A", edge: "#FFFFFF", decor: "cross" },
  { id: "botanical", name: "Olive Branch", bg: "#EEF2E8", ink: "#24303D", sub: "#7A5C22", edge: "#FFFFFF", decor: "botanical" },
  { id: "night", name: "Starlit Blue", bg: "#1F2E48", ink: "#E9D7AE", sub: "#E9D7AE", edge: "#C9A96E", decor: "night" },
  { id: "minimal", name: "Pure White", bg: "#FFFFFF", ink: "#24303D", sub: "#55606E", edge: "#FFFFFF", decor: "none" },
];

export const frameFromDesign = (r: { id: string; name: string; background_url: string; text_color: string }): Frame => ({
  id: `custom:${r.id}`, name: r.name, bg: "#FFFFFF", ink: r.text_color, sub: r.text_color, edge: "#FFFFFF", decor: "none", imageUrl: r.background_url,
});

/** Falls back to the first design if the chosen one is missing or has been deleted. */
export const getFrame = (frames: Frame[], id?: string) => frames.find((f) => f.id === id) ?? FRAMES[0];
