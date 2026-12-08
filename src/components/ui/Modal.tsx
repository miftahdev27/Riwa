"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./icons";

const subscribeToNothing = () => () => {};

/**
 * Accessible modal built on the native <dialog>: focus trap, ESC to close, backdrop click, labelled title.
 *
 * The dialog is portalled to <body>. Admin screens open an image picker from inside another dialog, and a
 * nested <dialog> became a child of the outer one: the browser put the picker above it, marked the outer
 * dialog inert, and closing the picker left the editor unusable (the picked image never reached the form).
 * As a body-level sibling each dialog keeps its own top-layer slot and the editor survives underneath.
 */
export function Modal({ open, onClose, title, children, variant = "center", wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; variant?: "center" | "left" | "right" | "top"; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Portal only after hydration: the server has no <body> to portal into.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  useEffect(() => {
    const d = ref.current;
    if (!d || !mounted) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open, mounted]);

  const pos =
    variant === "left" ? "drawer-left m-0 mr-auto h-full max-h-none w-[min(88vw,360px)] rounded-r-card"
    : variant === "right" ? "drawer-right m-0 ml-auto h-full max-h-none w-[min(92vw,400px)] rounded-l-card"
    : variant === "top" ? `m-0 mb-auto w-full max-w-none rounded-b-card sm:m-auto sm:rounded-card ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`
    : `m-0 mt-auto w-full max-w-none rounded-t-card sm:m-auto sm:rounded-card ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`;

  const dialog = (
    <dialog
      ref={ref}
      aria-label={title}
      // React routes a portal's events through its React parents, so a dialog opened from inside another
      // dialog delivered its `close` event to the outer one too and closed the editor underneath.
      // Only react to this dialog actually closing.
      onClose={(e) => { if (e.target === ref.current) onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`${pos} max-h-[92vh] overflow-y-auto bg-ivory p-0 shadow-2xl`}
    >
      {open && (
        <div className="flex min-h-full flex-col">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-sand bg-ivory px-5 py-3">
            <h2 className="font-display text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full hover:bg-sand"><CloseIcon /></button>
          </div>
          <div className="flex flex-1 flex-col p-5">{children}</div>
        </div>
      )}
    </dialog>
  );

  if (!mounted) return null;
  return createPortal(dialog, document.body);
}
