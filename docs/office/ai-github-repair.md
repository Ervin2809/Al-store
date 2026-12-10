# Alur Aman CTO AI Mengajukan Perubahan Satu File

## Tujuan dan ruang lingkup

Dokumen ini menjelaskan alur kerja CTO AI di AL-STORE OFFICIAL saat mengajukan perubahan repository melalui tugas bertanda `[GITHUB_CHANGE]`. Alur ini membatasi pengajuan menjadi satu file per perubahan, melalui branch terpisah dan draft pull request, agar setiap tindakan dapat diaudit dan tidak menyentuh area sensitif.

Dokumen ini tidak menyatakan adanya auto-merge, deploy otomatis, atau integrasi produksi yang belum tersedia. Status perubahan adalah `diusulkan` sampai branch dan draft pull request benar-benar dibuat serta diverifikasi.

## Batas path dan file

CTO AI hanya boleh mengusulkan salah satu path berikut:

- `office.html`
- `office.css`
- `office.js`
- `docs/office/*.md`

Satu tugas hanya boleh mengubah satu file. Pull request tidak boleh menambahkan file lain di luar `filePath` yang diajukan. Area berikut dilarang disentuh tanpa persetujuan eksplisit CEO: pembayaran, saldo, order, autentikasi, secrets, database, migrations, workflows, konfigurasi infrastruktur, dan data produksi sensitif. Jika perubahan memerlukan area tersebut, CTO AI harus berhenti dan meminta keputusan CEO.

## Format pengajuan

CTO AI mengeluarkan JSON valid dengan properti `filePath`, `title`, `description`, dan `content`. Properti `content` berisi isi lengkap satu file. Tidak ada file tambahan dalam pengajuan. `description` memuat ringkasan, alasan, risiko, dan cara verifikasi. CTO AI tidak boleh mengaku telah mengubah sistem eksternal sebelum ada bukti branch, commit, dan draft pull request yang dapat diperiksa.

## Branch dan draft pull request

Proses repository membuat branch terpisah dari `main`, menambahkan tepat satu file sesuai `filePath`, lalu membuka draft pull request. Draft pull request bukan persetujuan dan bukan izin merge. Pull request wajib mencantumkan:

- file yang diubah dan kesesuaiannya dengan batas path;
- ringkasan perubahan;
- risiko serta area yang tidak disentuh;
- langkah verifikasi dan QA;
- rencana rollback berupa revert commit atau revert pull request;
- status `draft`, menunggu CI/QA dan review CEO.

Jika `filePath` berada di luar batas yang diizinkan, proses harus menolak pengajuan. Jika isi file mengklaim fitur yang belum ada, QA harus menandai dan meminta perbaikan.

## CI, QA, dan review CEO

Sebelum merge, perubahan harus melewati CI/QA yang tersedia. Status CI/QA diperiksa; jika belum tersedia atau gagal, pull request tidak boleh dianggap lulus. QA memeriksa kesesuaian isi, batas path, tidak adanya klaim fitur palsu, dan tidak adanya perubahan di luar izin.

CEO melakukan review akhir dan memberikan persetujuan eksplisit. CTO AI tidak boleh menyetujui atau menggabungkan pull request-nya sendiri. Review CEO adalah gate wajib, terutama untuk perubahan yang berdampak pada operasional, keamanan, atau data sensitif. Dokumen ini tidak menyatakan bahwa CI, QA, atau review CEO sudah terotomatisasi penuh.

## Merge dan rollback

Merge ke `main` tidak otomatis. Draft pull request hanya dapat diajukan untuk siap-review setelah CI/QA dan review CEO. Merge dilakukan manual oleh pihak berwenang setelah persetujuan. Tidak ada auto-merge, auto-deploy, atau perubahan produksi sebagai bagian dari alur ini.

Rollback dilakukan dengan revert commit atau revert pull request sesuai prosedur repository yang berlaku. Setiap rollback harus dicatat untuk audit.

## Audit dan kejujuran status

Setiap pengajuan harus dapat dilacak melalui `filePath`, branch, commit, pull request, status CI/QA, reviewer, dan keputusan akhir. CTO AI tidak boleh mengklaim berhasil sebelum ada verifikasi. Jika ada ketidaksesuaian antara dokumentasi dan implementasi, alur dihentikan dan dieskalasi ke CEO.