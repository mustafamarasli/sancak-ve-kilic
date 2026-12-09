"""Seslendirme kayıt sunucusu (Sancak ve Kılıç).

Telefondan açılan kayıt sayfasını sunar, gelen kaydı saklar ve ffmpeg ile oyuna hazırlar:
  ham kayıt  -> seslendirme/ham/<medeniyet>/<birim>-<olay>.<uzantı>  (eski sürüm .eski-<zaman> olarak korunur)
  oyun sesi  -> public/audio/voices/<medeniyet>/<birim>-<olay>.mp3   (sessizlik kırpılır, ses düzeyi eşitlenir)

Çalıştırma: python3 -I tools/ses-kayit/sunucu.py  (127.0.0.1:8482, yol öneki /ses-kayit)
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

KOK = Path(__file__).resolve().parents[2]
SATIRLAR = KOK / "src/data/voiceLines.json"
HAM = KOK / "seslendirme/ham"
OYUN = KOK / "public/audio/voices"
SAYFA = Path(__file__).resolve().parent / "index.html"
ONEK = "/ses-kayit"
PORT = int(os.environ.get("SES_KAYIT_PORT", "8482"))
AZAMI_BAYT = 3 * 1024 * 1024
UZANTI = {"audio/webm": "webm", "audio/mp4": "m4a", "audio/aac": "m4a", "audio/ogg": "ogg", "audio/wav": "wav",
          "audio/x-wav": "wav", "audio/mpeg": "mp3"}
FILTRE = ("highpass=f=70,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=11")


def satirlar() -> dict:
    return json.loads(SATIRLAR.read_text(encoding="utf-8"))


def gecerli(civ: str, unit: str, event: str) -> bool:
    d = satirlar()
    return event in d["civs"].get(civ, {}).get("units", {}).get(unit, {})


def durum() -> dict:
    """Hazır oyun seslerinin listesi: {"ottomans/villager-select": değişme zamanı}."""
    sonuc = {}
    if OYUN.exists():
        for f in OYUN.glob("*/*.mp3"):
            sonuc[f"{f.parent.name}/{f.stem}"] = int(f.stat().st_mtime)
    return sonuc


def isle(kaynak: Path, hedef: Path) -> None:
    hedef.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".mp3", dir=hedef.parent, delete=False) as gecici:
        ara = Path(gecici.name)
    try:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(kaynak), "-af", FILTRE,
                        "-ac", "1", "-ar", "22050", "-b:a", "64k", str(ara)], check=True, timeout=60)
        if ara.stat().st_size < 500:
            raise ValueError("Kayıt boş görünüyor (ses algılanmadı).")
        os.replace(ara, hedef)
    finally:
        ara.unlink(missing_ok=True)


class Isleyici(BaseHTTPRequestHandler):
    server_version = "SesKayit/1"

    def log_request(self, code="-", size="-"):  # yöntem + yol (sorgu dahil, gövde yok) + durum kodu
        sys.stderr.write(f"{self.command} {self.path} {code}\n")

    def gonder(self, kod: int, govde: bytes, tur: str, ek: dict | None = None) -> None:
        self.send_response(kod)
        self.send_header("Content-Type", tur)
        self.send_header("Content-Length", str(len(govde)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (ek or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(govde)

    def json(self, kod: int, veri) -> None:
        self.gonder(kod, json.dumps(veri, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def yol(self) -> str:
        p = urlparse(self.path).path
        return p.removeprefix(ONEK)

    def do_GET(self):
        p = self.yol()
        if p in ("", "/"):
            if not urlparse(self.path).path.endswith("/"):
                return self.gonder(301, b"", "text/plain", {"Location": ONEK + "/"})
            return self.gonder(200, SAYFA.read_bytes(), "text/html; charset=utf-8")
        if p == "/api/satirlar":
            return self.json(200, satirlar())
        if p == "/api/durum":
            return self.json(200, durum())
        m = re.fullmatch(r"/ses/([a-z]+)/([A-Za-z]+-[a-z]+)\.mp3", p)
        if m:
            f = OYUN / m.group(1) / f"{m.group(2)}.mp3"
            if f.is_file():
                return self.gonder(200, f.read_bytes(), "audio/mpeg")
        return self.json(404, {"hata": "Bulunamadı"})

    def do_POST(self):
        if self.yol() != "/api/kayit":
            return self.json(404, {"hata": "Bulunamadı"})
        q = parse_qs(urlparse(self.path).query)
        civ, unit, event = (q.get(k, [""])[0] for k in ("civ", "unit", "event"))
        if not gecerli(civ, unit, event):
            return self.json(400, {"hata": "Geçersiz satır"})
        boy = int(self.headers.get("Content-Length") or 0)
        if not 0 < boy <= AZAMI_BAYT:
            return self.json(413, {"hata": "Kayıt çok uzun ya da boş"})
        veri = self.rfile.read(boy)
        tur = (self.headers.get("Content-Type") or "").split(";")[0].strip()
        uzanti = UZANTI.get(tur, "bin")
        klasor = HAM / civ
        klasor.mkdir(parents=True, exist_ok=True)
        ham = klasor / f"{unit}-{event}.{uzanti}"
        for eski in klasor.glob(f"{unit}-{event}.*"):
            if ".eski-" not in eski.name:
                eski.rename(eski.with_name(f"{eski.name}.eski-{time.strftime('%Y%m%d-%H%M%S')}"))
        ham.write_bytes(veri)
        try:
            isle(ham, OYUN / civ / f"{unit}-{event}.mp3")
        except Exception as hata:  # noqa: BLE001 - kullanıcıya anlaşılır mesaj
            return self.json(422, {"hata": f"Ses işlenemedi: {hata}"})
        return self.json(200, {"tamam": True, "anahtar": f"{civ}/{unit}-{event}"})


if __name__ == "__main__":
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg bulunamadı")
    ThreadingHTTPServer(("127.0.0.1", PORT), Isleyici).serve_forever()
