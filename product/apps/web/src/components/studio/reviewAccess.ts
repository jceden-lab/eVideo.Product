import type { ShotDeskPosition } from './shotDeskPages';
import type { StudioShot } from "./studioCatalog";
// Deliberately memory-only: refreshing or relaunching cannot restore a review session.
export const reviewAccess = { admitted: false, origin: '/home', resume: undefined as undefined | { directory: string; panel: string; desk?:ShotDeskPosition; shot?: StudioShot; canvas?: string; document?: Record<string,unknown> } };
