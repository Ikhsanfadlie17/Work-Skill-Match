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

## Tahap 02 · Evaluasi embedding E5

Instal dependensi eksperimen dari PowerShell, lalu jalankan semua sel di [notebook tahap 02](notebooks/02-evaluasi-embedding-e5.ipynb) dengan kernel `.venv`.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-e5.txt
```

Notebook menjalankan `intfloat/multilingual-e5-small` lewat ONNX Runtime di CPU. Pemakaian pertama mengunduh model dan tokenizer sekitar 487 MB dari model card Hugging Face. [Model dan lisensi](https://huggingface.co/intfloat/multilingual-e5-small)

| Metode | Precision@5 | Recall@5 | Rekomendasi relevan di lima besar |
| --- | ---: | ---: | ---: |
| TF-IDF | 62% | 71,92% | 31 |
| E5 | 64% | 72,92% | 32 |

Kenaikan berasal dari satu profil administrasi. Kedua metode menempatkan satu-satunya lowongan relevan di posisi pertama untuk profil Java dan profil Android. API web memakai TF-IDF sambil menunggu evaluasi E5 pada profil yang lebih beragam. [Tabel per profil](reports/02-perbandingan-e5.csv)

## Data awal

API pencarian membaca `data/lowongan.csv` dan `data/lowongan-tambahan.csv`. Kedua file memuat total 60 ringkasan lowongan publik MagangHub dengan tautan sumber. Tanggal rujukan mencatat kapan detail diambil. Cek status pendaftaran di halaman sumber.

Notebook evaluasi memakai 30 lowongan awal dari `data/lowongan.csv`, 10 profil sintetis dari `data/profil-uji.csv`, dan 300 penilaian dari `data/relevansi.csv`. Skor model dihitung pada kumpulan uji ini.

Baseline menandai konflik jenjang dan data pendidikan yang tidak lengkap sebagai **Perlu dicek**. Preferensi kota dipakai saat dua skor teks sama. Selengkapnya ada di [rencana tahap 01](docs/superpowers/plans/2026-12-08-baseline.md).
