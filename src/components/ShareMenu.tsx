import { downloadTextFile, slugify } from "../share";

interface ShareMenuProps {
  title: string;
  text: string;
  onCopy: () => void;
  onClose: () => void;
}

const item =
  "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors hover:brightness-125";
const itemStyle = { borderColor: "var(--border-strong)", color: "var(--text)", background: "var(--panel-3)" };

const icon = (path: string) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} style={{ color: "var(--accent)" }}>
    <path strokeLinecap="round" strokeLinejoin="round" d={path} />
  </svg>
);

/**
 * Share options for devices without a system share sheet (the Windows and Linux apps, some browsers):
 * copy, email, or save as a text file.
 */
export default function ShareMenu({ title, text, onCopy, onClose }: ShareMenuProps) {
  const encoded = encodeURIComponent(text);
  const mailto = `mailto:?subject=${encodeURIComponent(title)}&body=${encoded.replace(/%0A/g, "%0D%0A")}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ background: "rgba(10, 8, 5, 0.6)" }}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Share recipe"
        className="animate-pop-in w-full max-w-xs rounded-2xl border p-4"
        style={{ background: "var(--panel)", borderColor: "var(--border-strong)", boxShadow: "0 20px 40px -12px rgba(0,0,0,0.6)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
            Share {title}
          </h3>
          <button onClick={onClose} aria-label="Close share menu" className="text-lg leading-none" style={{ color: "var(--text-faint)" }}>
            ×
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <button className={item} style={itemStyle} onClick={onCopy}>
            {icon("M9 9h11v11H9zM5 15H4V4h11v1")}
            Copy recipe
          </button>
          <a className={item} style={itemStyle} href={mailto} target="_blank" rel="noopener noreferrer" onClick={onClose}>
            {icon("M3 6h18v12H3zM3 7l9 6 9-6")}
            Email
          </a>
          <button
            className={item}
            style={itemStyle}
            onClick={() => {
              downloadTextFile(`${slugify(title)}.txt`, text);
              onClose();
            }}
          >
            {icon("M12 4v11M7 10l5 5 5-5M5 20h14")}
            Save as text file
          </button>
        </div>
      </div>
    </div>
  );
}
