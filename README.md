# Work-Skill-Match

Pencari magang berdasarkan skill, pengalaman, dan data pendidikan. Aplikasi memakai Next.js untuk formulir dan hasil, serta FastAPI untuk menjalankan baseline TF-IDF di Python.

## Jalankan aplikasi web

Dari terminal di folder `Work-Skill-Match`, jalankan `npm run dev` lalu buka [http://127.0.0.1:3000](http://127.0.0.1:3000). Perintah itu menyalakan Next.js dan FastAPI. Gunakan **Coba profil contoh** untuk melihat hasil tanpa mengisi profil dari awal.

Untuk salinan baru, siapkan Node.js 20.9 atau lebih baru dan Python. Jalankan sekali dari PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-web.txt
npm ci
```

API menerima `POST /recommendations` di port 8010. Halaman web mengaksesnya lewat `/api/recommendations`. Jika katalog diperbarui, hentikan `npm run dev` dengan Ctrl+C lalu jalankan lagi agar API membaca data baru.

## Jalankan di VS Code

Notebook baseline memakai kernel Python.

1. Buka folder `Work-Skill-Match` melalui **File → Open Folder**.
2. Buka [`notebooks/01-baseline.ipynb`](notebooks/01-baseline.ipynb).
3. Di kanan atas notebook, pilih **Select Kernel → Python Environments**, lalu pilih Python dari `.venv`.
4. Tekan **Run All**. Ubah `profil_demo` untuk mencoba daftar skill sendiri.

Jika membuka salinan baru tanpa environment, jalankan ini dari terminal PowerShell di folder proyek.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Tes baseline bisa dijalankan dengan `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`.

## Data awal

`data/lowongan.csv` berisi 30 ringkasan lowongan publik MagangHub dan tautan sumber. Status pendaftaran setiap lowongan perlu dicek di sumber. `data/profil-uji.csv` berisi 10 profil sintetis dan `data/relevansi.csv` berisi label uji berdasarkan tinjauan tugas untuk 300 pasangan profil dan lowongan. Skor di notebook menggambarkan kumpulan uji ini.

Baseline menandai konflik jenjang dan data pendidikan yang tidak lengkap sebagai **Perlu dicek**. Preferensi kota dipakai saat dua skor teks sama. Selengkapnya ada di [rencana tahap 01](docs/superpowers/plans/2026-12-08-baseline.md).
