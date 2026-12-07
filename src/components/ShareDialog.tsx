"use client";

/* Sharing a spread: a picture of the open book for a feed or a story, or a printed page. */
import { useEffect, useState } from "react";
import { toCanvas } from "html-to-image";
import { useViewport } from "@/components/book/useViewport";

type Format = "square" | "story" | "print";
const FORMATS: { id: Format; label: string; note: string; w: number; h: number }[] = [
  { id: "square", label: "Square", note: "1080 × 1080, for a feed", w: 1080, h: 1080 },
  { id: "story", label: "Story", note: "1080 × 1920, for stories", w: 1080, h: 1920 },
  { id: "print", label: "Print", note: "A4 landscape, or save as PDF", w: 3508, h: 2480 },
];

/** A cover that will not load from another site is drawn as a plain paper block instead. */
const PLACEHOLDER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="15"><rect width="10" height="15" fill="#C9B79A"/></svg>');

/** The open book as it is on screen, at its design size. */
async function snapBook(): Promise<HTMLCanvasElement> {
  const node = document.querySelector<HTMLElement>("[data-book]");
  if (!node) throw new Error("There's no page open to share.");
  await document.fonts.ready;
  return toCanvas(node, {
    pixelRatio: 2,
    imagePlaceholder: PLACEHOLDER,
    // Drawn from its own top-left corner, unscaled, wherever the book sits on the desk. The copied
    // styles include logical insets, so "static" is the dependable way to drop the offset.
    style: { position: "static", transform: "none" },
    // Leave out the tabs (they hang off the edge) and anything marked as screen-only.
    filter: (n) => !(n instanceof HTMLElement && (n.tagName === "NAV" || n.dataset.noShare !== undefined)),
  });
}

const cssVar = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const fontOf = (variable: string) => getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || "cursive";

/** For a tall story the two pages sit one above the other instead of side by side. */
function stackPages(book: HTMLCanvasElement): HTMLCanvasElement {
  if (book.width / book.height < 1.2) return book; // a phone shows one page at a time
  const k = book.width / 1200; // the book is drawn 1200 wide; pages are 584 × 776
  const pw = 584 * k, ph = 776 * k, gap = 40 * k, tilt = 0.012;
  const c = document.createElement("canvas");
  c.width = pw + 40 * k; c.height = ph * 2 + gap + 40 * k;
  const ctx = c.getContext("2d")!;
  ([[14, -tilt, 20 * k], [602, tilt, 20 * k + ph + gap]] as const).forEach(([x, r, y]) => {
    ctx.save();
    ctx.translate(c.width / 2, y + ph / 2);
    ctx.rotate(r);
    ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 24 * k; ctx.shadowOffsetY = 8 * k;
    ctx.drawImage(book, x * k, 12 * k, pw, ph, -pw / 2, -ph / 2, pw, ph);
    ctx.restore();
  });
  return c;
}

/** The book on the desk, with the caption written underneath. */
function compose(snap: HTMLCanvasElement, format: (typeof FORMATS)[number], caption: string): HTMLCanvasElement {
  const book = format.id === "story" ? stackPages(snap) : snap;
  const c = document.createElement("canvas");
  c.width = format.w; c.height = format.h;
  const ctx = c.getContext("2d")!;
  const print = format.id === "print";
  ctx.fillStyle = print ? "#ffffff" : cssVar("--desk", "#5a3a25");
  ctx.fillRect(0, 0, c.width, c.height);

  const hand = fontOf("--font-caveat");
  const text = caption.trim();
  const pad = format.w * (print ? 0.05 : 0.06);
  const captionH = text ? format.w * (format.id === "story" ? 0.12 : 0.1) : 0;
  const markH = print ? 0 : format.w * 0.05;
  const room = { w: format.w - pad * 2, h: format.h - pad * 2 - captionH - markH };
  const k = Math.min(room.w / book.width, room.h / book.height);
  const bw = book.width * k, bh = book.height * k;
  const top = pad + (room.h - bh) / 2;
  ctx.save();
  if (!print && book === snap) { ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = format.w * 0.03; ctx.shadowOffsetY = format.w * 0.012; }
  ctx.drawImage(book, (format.w - bw) / 2, top, bw, bh);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (text) {
    ctx.fillStyle = print ? "#1F1B16" : cssVar("--desk-text", "#e9dfcb");
    let size = format.w * (format.id === "story" ? 0.07 : 0.05);
    ctx.font = `700 ${size}px ${hand}`;
    while (ctx.measureText(text).width > room.w && size > 20) { size -= 2; ctx.font = `700 ${size}px ${hand}`; }
    ctx.fillText(text, format.w / 2, top + bh + captionH / 2 + pad * 0.2);
  }
  if (!print) {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = cssVar("--desk-text", "#e9dfcb");
    ctx.font = `600 ${format.w * 0.026}px ${hand}`;
    ctx.fillText("kept in Readerly", format.w / 2, format.h - pad * 0.5 - markH / 2);
  }
  return c;
}

function printImage(url: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><title>Readerly spread</title><style>@page{size:A4 landscape;margin:10mm}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style><img src="${url}" alt="">`);
  doc.close();
  const img = doc.querySelector("img")!;
  const go = () => {
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    setTimeout(() => frame.remove(), 1000);
  };
  if (img.complete) go(); else img.onload = go;
}

export function ShareDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { mobile } = useViewport();
  const [format, setFormat] = useState<Format>("square");
  const [caption, setCaption] = useState("");
  const [book, setBook] = useState<HTMLCanvasElement | null>(null);
  const [out, setOut] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const spec = FORMATS.find((f) => f.id === format)!;
  const preview = out?.url ?? null;

  // Take the picture of the book once; the size and caption only redraw around it.
  useEffect(() => {
    let live = true;
    snapBook().then((c) => live && setBook(c)).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!book) return;
    let live = true;
    compose(book, spec, caption).toBlob((blob) => {
      if (live && blob) setOut({ blob, url: URL.createObjectURL(blob) });
    }, "image/png");
    return () => { live = false; };
  }, [book, spec, caption]);

  useEffect(() => () => { if (out) URL.revokeObjectURL(out.url); }, [out]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fileName = `${name.replace(/[^\w\- ]+/g, "").trim() || "spread"} (${spec.label.toLowerCase()}).png`;
  const file = out ? new File([out.blob], fileName, { type: "image/png" }) : null;
  const canShare = file != null && typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [file] });

  const download = () => {
    if (!out) return;
    const a = document.createElement("a");
    a.href = out.url; a.download = fileName;
    a.click();
  };
  const share = async () => {
    if (!file) return;
    try { await navigator.share({ files: [file], title: name }); }
    catch (e) { if ((e as Error).name !== "AbortError") setError("Sharing didn't work here. Download the picture instead."); }
  };

  const ready = preview != null && !error;
  const btn = { fontSize: 22, padding: "6px 16px", minHeight: 44, background: "var(--card)", border: "1.6px solid var(--ink)", borderRadius: 8, color: "var(--ink)", cursor: ready ? "pointer" : "wait", opacity: ready ? 1 : 0.5 } as const;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center" }} data-no-share>
      <div aria-hidden="true" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(24,14,6,.55)" }} />
      <section role="dialog" aria-modal="true" aria-label="Share this spread" className={mobile ? "" : "card-in"}
        style={{
          position: mobile ? "absolute" : "relative", background: "var(--card)", color: "var(--ink)", boxShadow: "0 16px 30px rgba(0,0,0,.4)", boxSizing: "border-box",
          display: "flex", gap: 24, padding: mobile ? 18 : "26px 30px",
          ...(mobile ? { inset: 0, flexDirection: "column", overflowY: "auto" } : { width: 860, maxWidth: "calc(100vw - 40px)", maxHeight: "calc(100vh - 40px)", transform: "rotate(-0.8deg)" }),
        }}>
        <div style={{ flex: "0 0 auto", width: mobile ? "100%" : 420, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.06)", borderRadius: 6, height: mobile ? 380 : 540, maxHeight: mobile ? undefined : "calc(100vh - 100px)", padding: 12, boxSizing: "border-box" }}>
          {preview && !error
            // eslint-disable-next-line @next/next/no-img-element -- a local blob, not something to optimise
            ? <img src={preview} alt={`Preview of the ${spec.label.toLowerCase()} picture`} style={{ maxWidth: "100%", maxHeight: "100%", boxShadow: "0 4px 10px rgba(0,0,0,.25)" }} />
            : <span className="hand" style={{ fontSize: 24, color: error ? "var(--stamp)" : "var(--pencil)" }}>{error ?? "Taking the picture… covers can take a few seconds."}</span>}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h1 className="hand" style={{ margin: 0, fontSize: 42, fontWeight: 700, lineHeight: 1 }}>Share it</h1>
            <button type="button" aria-label="Close" onClick={onClose} style={{ background: "transparent", border: "none", fontSize: 28, cursor: "pointer", color: "var(--ink)", minWidth: 44, minHeight: 44 }}>×</button>
          </header>
          <fieldset style={{ border: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <legend className="mono" style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--pencil)", marginBottom: 6 }}>Size</legend>
            {FORMATS.map((f) => (
              <label key={f.id} className="hand" style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 24, cursor: "pointer", minHeight: 36 }}>
                <input type="radio" name="share-format" checked={format === f.id} onChange={() => setFormat(f.id)} style={{ accentColor: "#D98C8C" }} />
                <span style={{ fontWeight: format === f.id ? 700 : 500 }}>{f.label}</span>
                <span className="mono" style={{ fontSize: 12, color: "var(--pencil)" }}>{f.note}</span>
              </label>
            ))}
          </fieldset>
          <label className="hand" style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 18 }}>
            <span className="mono" style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--pencil)" }}>Caption (optional)</span>
            <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={80} placeholder="a few words underneath"
              className="hand" style={{ fontSize: 26, fontWeight: 600, background: "transparent", border: "none", borderBottom: "1.6px solid var(--ink)", outline: "none", padding: "4px 0", color: "var(--ink)" }} />
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: "auto" }}>
            {format === "print" ? (
              <button type="button" className="hand" style={btn} disabled={!ready} onClick={() => preview && printImage(preview)}>Print or save as PDF</button>
            ) : (
              <>
                {canShare && <button type="button" className="hand" style={{ ...btn, background: "#D98C8C", fontWeight: 700 }} disabled={!ready} onClick={share}>Share…</button>}
                <button type="button" className="hand" style={btn} disabled={!ready} onClick={download}>Download picture</button>
              </>
            )}
          </div>
          <p className="hand" style={{ margin: 0, fontSize: 18, color: "var(--pencil)", lineHeight: 1.15 }}>
            The picture is made on this device. Covers from other sites may show as plain blocks.
          </p>
        </div>
      </section>
    </div>
  );
}
