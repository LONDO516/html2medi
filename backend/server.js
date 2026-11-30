const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");
const ffmpeg = require("ffmpeg-static");
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "HTML2MEDIA" }));

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, args);
    let err = "";
    child.stderr.on("data", d => err += d.toString());
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(err.slice(-1800) || "FFmpeg gagal")));
  });
}

function validate(body) {
  const html = body?.html;
  const duration = Number(body?.duration || 5);
  const width = Number(body?.width || 1280);
  const height = Number(body?.height || 720);
  const fps = Number(body?.fps || 30);
  if (typeof html !== "string" || !html.trim()) throw new Error("Kode HTML kosong.");
  if (Buffer.byteLength(html, "utf8") > 1024 * 1024) throw new Error("HTML maksimal 1 MB.");
  if (!Number.isFinite(duration) || duration < 1 || duration > 30) throw new Error("Durasi harus 1–30 detik.");
  if (![720, 1080, 1280, 1920].includes(width) || ![720, 1080, 1280, 1920].includes(height)) throw new Error("Resolusi tidak didukung.");
  if (![24, 30, 60].includes(fps)) throw new Error("FPS tidak didukung.");
  return { html, duration, width, height, fps };
}

app.post("/api/convert/mp4", async (req, res) => {
  let browser, dir;
  try {
    const { html, duration, width, height, fps } = validate(req.body);
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "html2media-"));
    const videoPath = path.join(dir, "recording.webm");
    const mp4Path = path.join(dir, "output.mp4");

    browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      recordVideo: { dir, size: { width, height } }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      document.documentElement.style.margin = "0";
      document.body && (document.body.style.margin = "0");
    });
    await page.waitForTimeout(duration * 1000);
    const video = page.video();
    await context.close();
    const recordedPath = await video.path();
    await browser.close();
    browser = null;

    await runFfmpeg([
      "-y", "-i", recordedPath, "-an",
      "-vf", `fps=${fps},scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
      "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", mp4Path
    ]);
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Disposition", 'attachment; filename="html2media.mp4"');
    res.sendFile(mp4Path, () => fs.rmSync(dir, { recursive: true, force: true }));
  } catch (error) {
    if (browser) await browser.close().catch(() => {});
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    res.status(400).json({ error: error.message || "Gagal membuat MP4." });
  }
});

app.post("/api/convert/mp3", async (req, res) => {
  let browser, dir;
  try {
    const { html, duration } = validate(req.body);
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "html2media-audio-"));
    const rawPath = path.join(dir, "audio.webm");
    const mp3Path = path.join(dir, "output.mp3");

    browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"] });
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.__h2mAudioChunks = [];
      window.__h2mAudioRecorder = null;
      window.__h2mAudioStream = null;
      const OriginalAudioContext = window.AudioContext || window.webkitAudioContext;
      if (OriginalAudioContext) {
        const contexts = [];
        const originalConnect = AudioNode.prototype.connect;
        const Wrapped = function(...args) {
          const ctx = new OriginalAudioContext(...args);
          try {
            const destination = ctx.createMediaStreamDestination();
            ctx.__h2mRecordDestination = destination;
            contexts.push(ctx);
          } catch {}
          return ctx;
        };
        Wrapped.prototype = OriginalAudioContext.prototype;
        window.AudioContext = Wrapped;
        window.webkitAudioContext = Wrapped;
        window.__h2mContexts = contexts;
        AudioNode.prototype.connect = function(destination, ...args) {
          const result = originalConnect.call(this, destination, ...args);
          if (destination && destination.context && destination === destination.context.destination) {
            try {
              const recordDest = destination.context.__h2mRecordDestination;
              if (recordDest) originalConnect.call(this, recordDest, ...args);
            } catch {}
          }
          return result;
        };
      }
    });
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.evaluate(async () => {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const contexts = window.__h2mContexts || [];
      let stream = null;
      if (contexts.length && contexts[0].__h2mRecordDestination) {
        const ctx = contexts[0];
        stream = ctx.__h2mRecordDestination.stream;
        try { await ctx.resume(); } catch {}
      }
      document.querySelectorAll("audio,video").forEach(el => {
        try {
          const s = el.captureStream ? el.captureStream() : null;
          if (s) {
            const tracks = s.getAudioTracks();
            if (tracks.length) {
              if (!stream) stream = new MediaStream();
              tracks.forEach(t => stream.addTrack(t));
            }
          }
          el.muted = false;
          el.volume = 1;
          const p = el.play(); if (p?.catch) p.catch(() => {});
        } catch {}
      });
      if (!stream || !stream.getAudioTracks().length) throw new Error("Tidak ditemukan sumber audio yang bisa direkam. Pastikan HTML menggunakan Web Audio API atau elemen audio/video.");
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      window.__h2mAudioRecorder = recorder;
      recorder.ondataavailable = e => { if (e.data && e.data.size) window.__h2mAudioChunks.push(e.data); };
      recorder.start(250);
    });
    await page.waitForTimeout(duration * 1000);
    const bytes = await page.evaluate(async () => {
      const r = window.__h2mAudioRecorder;
      if (!r) throw new Error("Perekam audio tidak aktif.");
      await new Promise(resolve => { r.onstop = resolve; r.stop(); });
      const blob = new Blob(window.__h2mAudioChunks, { type: "audio/webm" });
      const buf = await blob.arrayBuffer();
      return Array.from(new Uint8Array(buf));
    });
    fs.writeFileSync(rawPath, Buffer.from(bytes));
    await browser.close();
    browser = null;
    if (!fs.statSync(rawPath).size) throw new Error("Audio kosong. HTML mungkin tidak menghasilkan suara.");
    await runFfmpeg(["-y", "-i", rawPath, "-vn", "-codec:a", "libmp3lame", "-q:a", "3", mp3Path]);
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Disposition", 'attachment; filename="html2media.mp3"');
    res.sendFile(mp3Path, () => fs.rmSync(dir, { recursive: true, force: true }));
  } catch (error) {
    if (browser) await browser.close().catch(() => {});
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    res.status(400).json({ error: error.message || "Gagal membuat MP3." });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`HTML2MEDIA backend berjalan di port ${PORT}`));
