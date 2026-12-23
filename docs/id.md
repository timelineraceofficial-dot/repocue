# RepoCue untuk agen AI

RepoCue membaca file instalasi dan konfigurasi agen yang dipilih tanpa menjalankan kode target. Untuk repo publik, alat ini mengunduh metadata dan sebagian file GitHub sebelum proses clone.

## Tampilkan hasil langsung di chat tanpa hook

Dengan Node.js 22.14 atau lebih baru, buka terminal di folder kerja tepercaya. Tinjau [rilis dan checksum](https://github.com/timelineraceofficial-dot/repocue/releases/tag/v0.4.0) sebelum menjalankan perintah ini.

```powershell
npx https://github.com/timelineraceofficial-dot/repocue/releases/download/v0.4.0/repocue-0.4.0.tgz setup
```

Pilih klien dan gunakan mode chat. Tinjau lokasi dan isi file sebelum menyetujui. RepoCue menyimpan salinan program di `~/.repocue` agar tetap berfungsi setelah cache npx dibersihkan. Jika file tujuan sudah ada, tambahkan `--client codex --dry-run` setelah `setup` untuk melihat cuplikan konfigurasi. Pilih mode generik untuk menyalin program saja, lalu gabungkan cuplikan sesuai klien Anda.

### Pemasangan dari kode sumber

Jalankan dari folder RepoCue. Ganti lokasi contoh dengan folder kerja tempat Anda memakai agen.

```powershell
node bin/setup-chat.js codex
node bin/setup-chat.js codex --project "D:\ProyekSaya" --install
```

Ganti `codex` dengan `claude`, `cursor`, `gemini`, atau `vscode` sesuai klien. Perintah pertama menampilkan konfigurasi MCP dan instruksi. Perintah kedua membuat file baru. Jika konfigurasi sudah ada, gabungkan pratinjau secara manual. Untuk klien lain gunakan `node bin/setup-chat.js generic`.

Aktifkan server di klien dan buka chat baru. Coba minta agen mencari lalu memasang server MCP untuk browser. Sebelum instalasi, agen seharusnya menampilkan hasil dan meminta pilihan di chat. Jika agen tidak memanggil alatnya, minta ia memakai `repocue.inspect_github` secara eksplisit. Klien yang mendukung prompt MCP juga dapat memakai `review_github`.

**Tetap instal** berlaku untuk repo, commit dan tindakan yang sudah diperiksa. **Batalkan** menghentikan permintaan. **Cari alternatif** meminta perbandingan tanpa memasang apa pun. Bila pemeriksaan gagal, pilih **Periksa ulang**. Untuk BLOCK, hanya tersedia batal atau cari alternatif.

Mode chat bergantung pada kepatuhan agen. Mode ini tidak dapat mencegat perintah terminal secara paksa. Tidak ada jendela atau batas waktu 90 detik di mode chat.

## Coba dari folder RepoCue

```powershell
node examples/demo.js
node bin/repocue.js scan timelineraceofficial-dot/repocue --save ../awal.receipt.json
node bin/repocue.js check . --against ../awal.receipt.json
```

Ganti nama repo dan arahkan perintah kedua ke folder proyek yang sudah diunduh. Simpan berkas pembanding di luar proyek target. Cocokkan SHA yang tampil dengan hasil `git rev-parse HEAD` di folder target. Gunakan nama berkas baru untuk pemeriksaan berikutnya.

- **NO_FLAGS** berarti aturan yang dijalankan tidak menemukan tanda risiko pada file yang diperiksa.
- **REVIEW** berarti ada temuan atau cakupan pemeriksaan belum lengkap.
- **BLOCK** berarti hentikan instalasi dan periksa penyebabnya dalam lingkungan terisolasi.

Untuk memasang hook, tinjau `node bin/setup-hook.js`, lalu jalankan `node bin/setup-hook.js --install`. Jika sudah terpasang, buka **Settings → Hooks** di Codex, periksa perintah RepoCue dan setujui jika sesuai. Mulai sesi baru. Hook memeriksa perintah tertentu dan menolak hasil BLOCK. REVIEW memberi konteks kepada agen dan perintah masih bisa berjalan. Perbandingan dua versi dilakukan melalui CLI.

### Notifikasi interaktif di Windows

Untuk menampilkan dialog keputusan, jalankan `node bin/setup-hook.js --interactive --upgrade --install`, lalu tinjau ulang hook di Codex. Mode ini membutuhkan desktop Windows dan Windows PowerShell. Setiap kali perintah yang dikenali diperiksa, dialog menampilkan hasil dan pilihan berikut.

- **Tetap instal** atau **Tetap unduh** melanjutkan perintah melalui izin normal Codex. Pilihan ini dinonaktifkan untuk BLOCK.
- **Batalkan** menghentikan perintah. Menutup dialog atau tidak merespons selama 90 detik juga membatalkan.
- **Cari alternatif** menghentikan perintah dan meminta agen membandingkan pilihan serupa tanpa memasangnya. Hasil pencarian bergantung pada kemampuan agen dan koneksi.

Baca seluruh perintah di Codex sebelum menyetujui. Dialog hanya menampilkan ringkasan. Perintah yang terlewat oleh pencocokan, kegagalan proses hook atau batas waktu Codex bisa membuat perintah tetap berjalan.

Contoh permintaan untuk agen:

> Sebelum mengunduh repo, jalankan RepoCue scan. Jelaskan SHA, risiko, dan file yang terlewat dalam bahasa Indonesia. Tunggu konfirmasi saya. Sebelum memasang dependensi, jalankan check dengan berkas pembanding tadi dan laporkan perubahan.

Baca [batas pemeriksaan](../SECURITY.md). Alat ini tidak memeriksa semua kode atau dependensi.
