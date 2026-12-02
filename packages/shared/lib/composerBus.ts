// Cross-component event bus for the globally-mounted ComposerModal
// (rendered once in ComposeFAB, inside the root layout).
// Any component calls openComposer(tab) to open it; ComposeFAB listens.
// Components that need post-submit behaviour subscribe to onComposerSuccess.

import type { ComposerTab, InitialQuote, InitialReview } from "@/components/pulse/ComposerModal";

const OPEN_EVENT = "moveee:open-composer";
const SUCCESS_EVENT = "moveee:composer-success";

export interface ComposerOpenPayload {
  tab: ComposerTab;
  initialQuote?: InitialQuote;
  initialReview?: InitialReview;
  hubId?: number;
}

export function openComposer(tab: ComposerTab = "update", extras?: Pick<ComposerOpenPayload, "initialQuote" | "initialReview" | "hubId">): void {
  window.dispatchEvent(new CustomEvent<ComposerOpenPayload>(OPEN_EVENT, { detail: { tab, ...extras } }));
}

export function onOpenComposer(handler: (payload: ComposerOpenPayload) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<ComposerOpenPayload>).detail);
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

export function notifyComposerSuccess(tab: ComposerTab): void {
  window.dispatchEvent(new CustomEvent<{ tab: ComposerTab }>(SUCCESS_EVENT, { detail: { tab } }));
}

export function onComposerSuccess(handler: (tab: ComposerTab) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<{ tab: ComposerTab }>).detail.tab);
  window.addEventListener(SUCCESS_EVENT, listener);
  return () => window.removeEventListener(SUCCESS_EVENT, listener);
}
