"use client";

import { useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
type SavedFile = { id: string; name: string; createdAt: string; size: number };

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [items, setItems] = useState<SavedFile[]>([]);
  const [message, setMessage] = useState("Masukkan token admin untuk melihat file HTML.");
  const [busy, setBusy] = useState(false);

  async function loadFiles() {
    setBusy(true);
    setMessage("Memuat daftar file...");
    try {
      const res = await fetch(`${API}/api/admin/html`, { headers: { "x-admin-token": token } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengambil daftar.");
      setItems(data.items || []);
      setMessage(`${(data.items || []).length} file tersimpan di server.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally { setBusy(false); }
  }

  async function downloadFile(file: SavedFile) {
    try {
      const res = await fetch(`${API}/api/admin/html/${file.id}/download`, { headers: { "x-admin-token": token } });
      if (!res.ok) throw new Error("Unduhan gagal. Periksa token admin.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = file.name || "download.html"; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unduhan gagal."); }
  }

  async function deleteFile(file: SavedFile) {
    if (!confirm(`Hapus ${file.name} dari server?`)) return;
    try {
      const res = await fetch(`${API}/api/admin/html/${file.id}`, {
        method: "DELETE", headers: { "x-admin-token": token }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus.");
      setItems(old => old.filter(x => x.id !== file.id));
      setMessage("File berhasil dihapus.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Gagal menghapus."); }
  }

  return (
    <main className="adminWrap">
      <a href="/" style={{color:"#54e3d1",textDecoration:"none"}}>← Kembali ke HTML2MEDIA</a>
      <h1 style={{marginBottom:6}}>Admin — Penyimpanan HTML</h1>
      <p style={{color:"#8290a4",fontSize:13}}>Daftar semua HTML yang disimpan pengguna ke server.</p>
      <section className="adminCard">
        <label style={{fontSize:12,color:"#8290a4"}}>ADMIN TOKEN</label>
        <input className="adminInput" type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="Masukkan ADMIN_TOKEN dari pengaturan server" />
        <button className="adminButton" disabled={busy || !token} onClick={loadFiles}>{busy ? "Memuat..." : "Lihat File Tersimpan"}</button>
        <p style={{fontSize:12,color:"#54e3d1"}}>{message}</p>
      </section>
      <section className="adminCard">
        <h3 style={{marginTop:0}}>File HTML ({items.length})</h3>
        {items.length === 0 ? <p style={{color:"#8290a4",fontSize:12}}>Belum ada daftar yang ditampilkan.</p> : items.map(file => (
          <div className="fileRow" key={file.id}>
            <div className="fileMeta">
              <strong>{file.name}</strong>
              <small>{new Date(file.createdAt).toLocaleString("id-ID")} • {(file.size / 1024).toFixed(1)} KB</small>
            </div>
            <div className="fileActions">
              <button onClick={() => downloadFile(file)}>Download</button>
              <button onClick={() => deleteFile(file)}>Hapus</button>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
