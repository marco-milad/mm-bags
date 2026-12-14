import type { Guide } from "./types";
import { bridalSet } from "./bridal-set";
import { cabinByAirline } from "./cabin-by-airline";
import { hardVsSoft } from "./hard-vs-soft";
import { materials } from "./materials";
import { pricesEgypt } from "./prices-egypt";
import { sizeGuide } from "./size-guide";
import { umrahGulf } from "./umrah-gulf";
import { weightBySize } from "./weight-by-size";

/** Display order on /guides. */
export const GUIDES: ReadonlyArray<Guide> = [
  weightBySize,
  sizeGuide,
  pricesEgypt,
  umrahGulf,
  bridalSet,
  cabinByAirline,
  hardVsSoft,
  materials,
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export { formatGuideDate } from "./format";
export type { Guide } from "./types";
