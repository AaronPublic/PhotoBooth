import type { FilterId } from "./filters";
import type { Frame } from "./frames";
import type { Layout } from "./layouts";
import { Caption } from "./canvas";
import { renderSpec, specFromBuiltin } from "./template";

export { canvasToBlob, coverCrop, loadImage } from "./canvas";
export type { Caption } from "./canvas";

/** Built-in layout + frame. Pure: call again with another frame/filter to restyle without retaking. */
export function composeStrip(canvas: HTMLCanvasElement, layout: Layout, frame: Frame, filterId: FilterId, photos: (HTMLCanvasElement | null)[], caption: Caption) {
  return renderSpec(canvas, specFromBuiltin(layout, frame), { photos, filter: filterId, caption });
}
