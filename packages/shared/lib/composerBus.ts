// Cross-component event bus for the globally-mounted ComposerModal
// (rendered once in ComposeFAB, inside the root layout).
// Any component calls openComposer(tab) to open it; ComposeFAB listens.
// Components that need post-submit behaviour subscribe to onComposerSuccess.

import type { ComposerTab } from "@/components/pulse/ComposerModal";

const OPEN_EVENT = "moveee:open-composer";
const SUCCESS_EVENT = "moveee:composer-success";

export function openComposer(tab: ComposerTab = "update"): void {
  window.dispatchEvent(new CustomEvent<{ tab: ComposerTab }>(OPEN_EVENT, { detail: { tab } }));
}

export function onOpenComposer(handler: (tab: ComposerTab) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<{ tab: ComposerTab }>).detail.tab);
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
