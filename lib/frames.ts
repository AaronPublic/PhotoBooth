export type Frame = {
  id: string;
  name: string;
  bg: string;
  ink: string;
  sub: string;
  /** photo border colour */
  edge: string;
  decor: "gold" | "botanical" | "night" | "none";
  /** custom background uploaded by the couple */
  imageUrl?: string;
};

export const FRAMES: Frame[] = [
  { id: "gold", name: "Classic Gold", bg: "#FFFDF9", ink: "#2B2B2B", sub: "#7A5C22", edge: "#FFFFFF", decor: "gold" },
  { id: "botanical", name: "Botanical", bg: "#EEF2E8", ink: "#2B2B2B", sub: "#7A5C22", edge: "#FFFFFF", decor: "botanical" },
  { id: "night", name: "Midnight Gold", bg: "#26262B", ink: "#C9A96E", sub: "#C9A96E", edge: "#C9A96E", decor: "night" },
  { id: "minimal", name: "Minimal", bg: "#FFFFFF", ink: "#2B2B2B", sub: "#5F5A52", edge: "#FFFFFF", decor: "none" },
];

export const frameFromDesign = (r: { id: string; name: string; background_url: string; text_color: string }): Frame => ({
  id: `custom:${r.id}`, name: r.name, bg: "#FFFFFF", ink: r.text_color, sub: r.text_color, edge: "#FFFFFF", decor: "none", imageUrl: r.background_url,
});

export const getFrame = (frames: Frame[], id: string) => frames.find((f) => f.id === id) ?? FRAMES[0];
