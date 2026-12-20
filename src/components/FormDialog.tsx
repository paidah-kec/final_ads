'use client';
import { useEffect, useRef, type ReactNode } from 'react';
export default function FormDialog({children, label, error, onDismiss}: {children:ReactNode; label:string; error?:string; onDismiss:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { if(el?.open) el.close(); };
  }, []);
  return <dialog ref={dialog} aria-label={label} className="nabila-dialog" onCancel={event => {event.preventDefault(); onDismiss();}}>
    {error && <p role="alert" className="p-3 mb-4 rounded-lg bg-red-50 text-red-700 text-sm">{error}</p>}
    {children}
  </dialog>;
}
