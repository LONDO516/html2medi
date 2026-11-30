"use client";

import { useMemo, useRef, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const STARTER = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  * { box-sizing: border-box }
  body {
    margin: 0; height: 100vh; display: grid; place-items: center;
    overflow: hidden; color: white; font-family: Arial, sans-serif;
    background: radial-gradient(circle at 30% 20%, #334155, #080b14 65%);
  }
  .scene { text-align: center; }
  .orb {
    width: 120px; height: 120px; margin: 0 auto 24px; border-radius: 50%;
    background: linear-gradient(135deg, #67e8f9, #6366f1);
    box-shadow: 0 0 60px #6366f1; animation: float 2s ease-in-out infinite alternate;
  }
  h1 { letter-spacing: 5px; animation: glow 1.5s infinite alternate; }
  @keyframes float { to { transform: translateY(-35px) rotate(25deg) scale(1.12) } }
  @keyframes glow { to { text-shadow: 0 0 25px #67e8f9; color: #a5f3fc } }
</style>
</head>
<body>
  <main class="scene"><div class="orb"></div><h1>HTML2MEDIA</h1><p>Animasi HTML menjadi video</p></main>
</body>
</html>`;

export default function Home() {
  const [html, setHtml] = useState(STARTER);
  const [duration, setDuration] = useState(5);
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(720);
  const [fps, setFps] = useState(30);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Siap digunakan.");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const previewDoc = useMemo(() => html, [html]);

  function loadFile(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".html") && file.type !== "text/html") {
      setMessage("Pilih file .html terlebih dahulu.");
      return;
    }
    if (file.size > 1024 * 1024) {
      setMessage("Ukuran file maksimal 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setHtml(String(reader.result || ""));
      setMessage(`File ${file.name} berhasil dimuat.`);
      setDownloadUrl("");
    };
    reader.readAsText(file);
  }

  async function convert(format: "mp4" | "mp3") {
    if (!html.trim()) return setMessage("Masukkan kode HTML terlebih dahulu.");
    setBusy(true);
    setDownloadUrl("");
    setMessage(`Sedang membuat ${format.toUpperCase()}...`);
    try {
      const response = await fetch(`${API}/api/convert/${format}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html, duration, width, height, fps })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Server gagal (${response.status})`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const name = `html2media-${Date.now()}.${format}`;
      setDownloadUrl(url);
      setDownloadName(name);
      setMessage(`${format.toUpperCase()} berhasil dibuat.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brandIcon">H</span> HTML2MEDIA</a>
        <span className="topTag">HTML CONVERTER</span>
      </header>

      <section className="hero">
        <div className="eyebrow">CREATE • RENDER • DOWNLOAD</div>
        <h1>Ubah HTML menjadi <span>media.</span></h1>
        <p>Masukkan file atau kode HTML, lihat pratinjau, lalu render menjadi MP4 atau MP3.</p>
      </section>

      <section className="workspace">
        <div className="panel editorPanel">
          <div className="panelHead">
            <div><span className="dot"></span><b>EDITOR HTML</b></div>
            <button className="smallBtn" onClick={() => fileRef.current?.click()}>＋ Upload HTML</button>
            <input ref={fileRef} hidden type="file" accept=".html,text/html" onChange={e => loadFile(e.target.files?.[0])} />
          </div>
          <textarea spellCheck={false} value={html} onChange={e => { setHtml(e.target.value); setDownloadUrl(""); }} />
          <div className="editorFoot"><span>HTML / CSS / JavaScript</span><span>{new Blob([html]).size.toLocaleString("id-ID")} byte</span></div>
        </div>

        <div className="panel previewPanel">
          <div className="panelHead"><div><span className="liveDot"></span><b>LIVE PREVIEW</b></div><span className="muted">Pratinjau</span></div>
          <iframe title="HTML Preview" sandbox="allow-scripts allow-forms" srcDoc={previewDoc} />
          <div className="previewFoot">Pratinjau berjalan di dalam browser.</div>
        </div>
      </section>

      <section className="panel settings">
        <div className="panelHead"><b>PENGATURAN RENDER</b><span className="muted">Sesuaikan hasil video</span></div>
        <div className="settingsGrid">
          <label>Durasi
            <select value={duration} onChange={e => setDuration(Number(e.target.value))}>
              {[5, 10, 15, 20, 30].map(v => <option key={v} value={v}>{v} detik</option>)}
            </select>
          </label>
          <label>Resolusi
            <select value={`${width}x${height}`} onChange={e => { const [w,h] = e.target.value.split("x").map(Number); setWidth(w); setHeight(h); }}>
              <option value="1280x720">HD — 1280 × 720</option>
              <option value="1920x1080">Full HD — 1920 × 1080</option>
              <option value="720x1280">Vertikal — 720 × 1280</option>
              <option value="1080x1080">Kotak — 1080 × 1080</option>
            </select>
          </label>
          <label>Frame rate
            <select value={fps} onChange={e => setFps(Number(e.target.value))}>
              <option value={24}>24 FPS</option><option value={30}>30 FPS</option><option value={60}>60 FPS</option>
            </select>
          </label>
        </div>
        <div className="actions">
          <button className="convertBtn mp4" disabled={busy} onClick={() => convert("mp4")}>{busy ? "Memproses..." : "▶ Buat Video MP4"}</button>
          <button className="convertBtn mp3" disabled={busy} onClick={() => convert("mp3")}>{busy ? "Memproses..." : "♫ Buat Audio MP3"}</button>
        </div>
        <div className="status" role="status">{busy && <span className="spinner" />}{message}</div>
        {downloadUrl && <a className="downloadBtn" href={downloadUrl} download={downloadName}>↓ Download {downloadName}</a>}
      </section>
      <footer>HTML2MEDIA <span>•</span> Render HTML menjadi media digital</footer>
    </main>
  );
}
