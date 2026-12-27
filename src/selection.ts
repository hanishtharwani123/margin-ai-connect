export interface SelectionInfo {
  text: string;
  left: number;
  top: number;
  bottom: number;
}
export function readSelection(
  root: HTMLElement,
  selection: Selection | null,
): SelectionInfo | null {
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  // Controls and explicitly excluded descendants must never contribute text.
  const blocked =
    '[data-margin-ignore],input,select,textarea,button,[contenteditable]:not([contenteditable="false"]),[hidden],[aria-hidden="true"]';
  for (const el of root.querySelectorAll(blocked)) if (range.intersectsNode(el)) return null;
  const text = selection.toString().trim();
  if (!text) return null;
  const rect = range.getBoundingClientRect();
  return { text, left: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom };
}

export function toolbarPosition(
  rect: SelectionInfo,
  w: number,
  h: number,
  viewport: { width: number; height: number },
) {
  const clamp = (n: number, max: number) => Math.max(8, Math.min(n, max - 8));
  const top = rect.top - h - 9;
  return {
    left: clamp(rect.left - w / 2, viewport.width - w),
    top: clamp(top >= 8 ? top : rect.bottom + 9, viewport.height - h),
  };
}
