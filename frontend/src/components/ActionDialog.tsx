import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface Props {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  /** The dialog stays open and shows the message if this rejects. */
  onConfirm: (form: FormData) => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}

/** A modal that runs one async action. Shared by the duck form and the delete prompt. */
export function ActionDialog({ title, confirmLabel, danger, onConfirm, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(form: FormData) {
    setBusy(true);
    setError(undefined);
    try {
      await onConfirm(form);
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        {error && <p role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={danger ? 'danger' : 'primary'} disabled={busy}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
