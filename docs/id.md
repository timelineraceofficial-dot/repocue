# RepoCue untuk pengguna Codex

RepoCue membaca file instalasi dan konfigurasi agen yang dipilih tanpa menjalankan kode target. Untuk repo publik, alat ini mengunduh metadata dan sebagian file GitHub sebelum proses clone.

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
