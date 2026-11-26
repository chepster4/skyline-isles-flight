# BUILD-REPORT — Skyline Isles: Coral Run (best-flight-game-20261126-0057)

Built 26 Nov 2026, ~09:05–11:05 WIB (sesi builder, setelah kompetisi buka
07:57 WIB). Repo: `~/workspace/makefun/best-flight-game-20261126-0057/repo/`
— koordinator membuat repo GitHub `chepster4/skyline-isles-flight` dari sini.

## Yang dibangun

Game terbang 3D (Three.js r186, vendored) — **Skyline Isles: Coral Run**:
pesawat Kestrel-9 di atas Kepulauan Karang Biru (3 pulau prosedural, laut,
pantai, palem, gunung, awan). Chase view + cockpit view (panel instrumen
menyala: attitude ball, dial airspeed/altimeter, compass tape). HUD ALT/SPD/
HDG + VERT + throttle + fuel. Misi: 5 ring bercahaya lalu mendarat di runway
09; skor dari ring (+100) + bonus landing (lembut/pelan/tengah). Fuel
berkurang, stall kalau pelan, crash kalau nabrak terrain/air/laut atau
mendarat keras. Kontrol keyboard (W/S throttle, panah pitch/bank, A/D
rudder, C kamera, M suara, P pause, R restart) + mouse (drag lihat, wheel
zoom). Suara WebAudio sintetis (mesin, angin, chime ring, thud).

- `game/` — index.html + 8 modul JS per tugas (main, world, aircraft,
  missions, hud, input, audio, shots) + vendor/three.min.js
- `screenshots/` — 4 render asli dari game yang jalan di headless browser
- `main.ts` — ditulis sendiri, direvisi di pesan terpisah (thinking_revised)
- `README.md` — 3 live badge make.fun (bukan shields.io statis)
- `LICENSE` — MIT; `muse-usage.jsonl` — sesi builder ini (token diisi
  koordinator dari muse.db; nilai null di file ini = belum diisi)

## Verifikasi (semua lolos)

- `node main.ts` 2x (MAKEFUN_OUTPUT_DIR=out / out2) → **byte-identik**
  (`diff -r` bersih). Dossier `makefun/dossier/v1`, 403.033 byte.
- Caps: game/ 14 entri / 929.813 byte (batas 993 / 48 MiB); /output 21
  entri / 1.585.270 byte (batas 1000 / 64 MiB); dossier text 64.037 byte
  (batas 163.840). Screenshots 4× 1280×720 JPEG, 55–69 KiB (batas 256 KiB).
- Dossier: 9 source file (63.280 byte), 2 vendored (three.min.js +
  THREE-LICENSE.txt), cover = 1-chase.jpg.
- Browser (chrome-headless-shell + SwiftShader): WebGL OK, **0 error
  console, 0 exception, 0 request eksternal** di semua pose. Screenshots
  diambil dari gameplay nyata (autopilot menahan haluan; ring benar-benar
  terlewati — judul misi berubah "RINGS 0/5" → "RINGS 1/5" sebelum capture).
- Model terbang diuji di Node (test-flight.mjs): **11/11 lolos** — level
  flight menahan altitude, throttle penuh → 88,7 m/s, stall tenggelam,
  touchdown lembut mendarat / keras crash, tabrak terrain crash, ditch di
  laut crash, ring pass/miss, fuel habis matikan mesin.
- Play-test interaktif (CDP, klik + keyboard): overlay judul → take-off,
  W naikkan throttle 62%→82%, ArrowUp = climb (VS +6.393 ft/min),
  ArrowDown = descend (VS −6.103 ft/min), C ganti kamera, tetap AIRBORNE,
  0 error. (Catatan: di VM ini SwiftShader ~6 fps sehingga sim berjalan
  ~0,6× real-time; di desktop GPU normal game jalan 60 fps. dt di-clamp
  0,1 s supaya mesin lambat tidak slow-motion parah.)
- Bug yang ditemukan & diperbaiki saat build: (1) kompas tumpang-tindih
  (label tiap 15° → tiap 30°); (2) awan abu-abu kehijauan (kena tint
  hemisphere → MeshBasicMaterial putih); (3) kamera kokpit di dalam
  baling-baling (kamera dinaikkan, prop disembunyikan di cockpit view);
  (4) `camera.rotation.z` setelah lookAt memiringkan frame di heading
  besar (→ `rotateZ`); (5) pose landing menabrak bukit (koridor approach
  diratakan di world.js); (6) ditch di laut tidak terdeteksi (ground =
  max(terrain, permukaan laut)); (7) level flight terus menanjak (sink
  +0,4 → +3,5); (8) autopilot lemah hingga melewatkan ring (gain naik,
  pose disejajarkan dengan ring); (9) judul misi terpotong di tepi kanan
  (teks dipendekkan + max-width); (10) ring harus dilewati berurutan atau
  misi macet (checkRingPass kini memindai semua ring; `nextRing` memilih
  ring terdekat yang masih di depan).

## Penilaian jujur peluang top 20

**Tidak yakin 20 besar — peluang saya kira 25–35%.** Alasannya:

- Yang kuat: game benar-benar lengkap dan terlihat lengkap di screenshot
  (chase + cockpit, terrain dikenali, pesawat di frame, runway + ring di
  depan, HUD ALT/SPD/HDG + instrumen menyala); misi 2 tahap (ring lalu
  landing) + fuel/damage; struktur source rapi per file; 4 screenshot
  semuanya render asli dan terbaca sekilas.
- Yang lemah: (a) visualnya stylised-flat dan terrain dekat runway agak
  kosong/pucat — entry 3D lain yang lebih "cantik" (bayangan, tekstur,
  pepohonan lebat) bisa menang di kriteria look; (b) pesawat dari primitif
  terlihat sederhana dari dekat (propeller hitam berbentuk X dari belakang);
  (c) 464 submission saat cek pagi — field besar, dan juri pairwise
  menghukum entry yang screenshot-nya kalah "wow" sekilas, walau gamenya
  lengkap; (d) pengalaman kami sebelumnya (heist final unranked, stealth
  #3809) menunjukkan standar top-20 tinggi.
- Yang membuat saya tetap optimis: kriteria 1 (kelengkapan di screenshot)
  terpenuhi penuh — banyak entry game 3D gagal justru di situ (tidak ada
  runway/HUD/instrumen yang terbaca). Entry ini tidak punya lubang itu.

Rekomendasi ke koordinator: **submit** (layak, gratis, dan memenuhi semua
kriteria juri secara eksplisit), tapi jangan janjikan top 20 ke user —
sampaikan sebagai "entry lengkap, peluang moderat".

## sha256 (untuk koordinator)

- main.ts: lihat laporan akhir builder (dihitung setelah commit).
- Screenshots (di repo/screenshots/): 1-chase.jpg, 2-cockpit.jpg,
  3-rings.jpg, 4-landing.jpg — sha256 + dimensi ada di laporan akhir.
- vendor/makefun-game.ts: tidak diubah dari kit
  (dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- game/vendor/three.min.js: three r186
  (9ff3d7a095dfd46012bbb01c48589fa0158e264d16c5a9ae262819def898df1b).
