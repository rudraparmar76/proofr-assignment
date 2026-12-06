"use client";
import { useEffect, useRef } from "react";

export default function Drawer({ title, close, children, compare = false }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={compare ? "compare" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="sheet">
        <header className="sheet-head">
          {compare ? <h2>{title}</h2> : <strong>{title}</strong>}
          <button className="close" aria-label="Close panel" onClick={close}>
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

