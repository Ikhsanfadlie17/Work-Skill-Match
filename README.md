<img src="public/wsm-logo.webp" width="140" alt="Logo Work Skill Match">

# Work Skill Match

Aplikasi untuk **mencari, membandingkan, dan memilih lowongan magang** berdasarkan keahlian, pengalaman, dan minat. Pengguna bisa melihat alasan rekomendasi, menambahkan lowongan yang mereka temukan sendiri, lalu memilih posisi yang paling menarik untuk ditindaklanjuti.

## Coba alurnya

1. Klik **Coba profil contoh** atau isi keahlian, pengalaman, bidang minat, dan kota pilihan. Aplikasi menampilkan hingga **lima rekomendasi** beserta ringkasan tugas, istilah yang cocok, sumber, dan waktu pencarian.
2. Klik **Tambah lowongan** untuk mencatat posisi dari LinkedIn, JobStreet, atau halaman karier lain. Posisi dan perusahaan wajib diisi. Lokasi, tugas, skill, syarat, dan tautan bisa ditambahkan sesuai informasi yang tersedia.
3. Pilih **Bandingkan** pada dua atau tiga lowongan, lalu klik **Bandingkan pilihan**. Bandingkan tugas, kecocokan profil, skill, syarat, lokasi, dan sumber secara berdampingan.
4. Tandai satu posisi sebagai **Pilihan utama**. Entri manual dan pilihan utama tersimpan di browser pada alamat aplikasi yang sama.

## Cara kerjanya

```mermaid
flowchart LR
    A[Profil pengguna] --> B[FastAPI]
    C[Situs karier publik dan API opsional] --> B
    B --> D[Filter magang, hapus duplikat, urutkan dengan TF-IDF]
    D --> E[Hingga lima rekomendasi]
    F[Lowongan manual di browser] --> G[Bandingkan dua atau tiga posisi]
    E --> G
    G --> H[Pilihan utama pengguna]
```

- **Pencarian live.** Pada setiap pencarian, FastAPI meminta daftar iklan dari sumber, menyaring posisi magang dan kota pilihan, lalu menggabungkan hasil. Jika satu penyedia gagal, aplikasi menampilkan hasil dari penyedia yang merespons.
- **Peringkat web.** TF-IDF dan cosine similarity membandingkan skill, pengalaman, serta minat dari profil dengan judul dan deskripsi lowongan. Syarat pendidikan yang kurang lengkap ditandai **Perlu dicek**.
- **Entri manual.** Aplikasi mencocokkan istilah skill yang ditulis pengguna secara langsung. Data yang dimasukkan dan pilihan utama disimpan melalui `localStorage`.
- **Privasi pencarian.** Untuk penyedia pencarian opsional, FastAPI mengirim kata kunci bidang minat dan kota. Skill serta pengalaman dipakai di FastAPI untuk menghitung kecocokan. Entri manual disimpan di browser.
- **Antarmuka.** Tampilan responsif, formulir dan tabel yang bisa dipakai dengan keyboard, serta animasi yang mengikuti preferensi pengurangan gerakan.

## Sumber lowongan

| Sumber | Cara terhubung | Cakupan |
| --- | --- | --- |
| GoTo Group | API publik Lever | Posisi magang di Indonesia yang diterbitkan pada situs karier GoTo Group |
| aCommerce dan StraitsX | API publik Greenhouse | Posisi magang di Indonesia dari dua situs karier tersebut |
| Jooble Indonesia | Opsional, membutuhkan `JOOBLE_API_KEY` | Hasil pencarian regional dari Jooble |
| Google Jobs melalui SerpApi | Opsional, membutuhkan `SERPAPI_API_KEY` | Lowongan yang dikembalikan Google Jobs untuk kueri dan lokasi pengguna |

Lowongan dari situs lain, termasuk LinkedIn dan JobStreet, dapat ditambahkan melalui formulir manual. Periksa status pendaftaran dan syarat rinci di halaman sumber. Jumlah lowongan berubah mengikuti iklan yang tersedia saat pencarian.

## Jalankan di komputer

Perintah berikut memakai Windows PowerShell. Siapkan **Node.js 20.9 atau lebih baru** dan Python. Proyek ini diuji dengan Node.js 22 dan Python 3.13.

```powershell
git clone https://github.com/Ikhsanfadlie17/Work-Skill-Match.git
cd Work-Skill-Match
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-web.txt
npm ci
npm run dev
```

Buka [localhost:3000](http://127.0.0.1:3000). Perintah `npm run dev` menyalakan Next.js dan FastAPI sekaligus. Frontend meneruskan permintaan `POST /api/recommendations` ke FastAPI di port 8010.

### Tambahkan penyedia opsional

Sumber karier publik aktif setelah aplikasi dijalankan. Untuk menambah cakupan, buat `.env.local` di folder proyek dan masukkan kunci dari [Jooble Indonesia](https://id.jooble.org/api/about) atau [SerpApi](https://serpapi.com/google-jobs-api).

```dotenv
JOOBLE_API_KEY=
SERPAPI_API_KEY=
```

Jalankan ulang server setelah mengubah kunci. Git mengabaikan `.env.local`, dan FastAPI membaca kunci di sisi server.

## Evaluasi model rekomendasi

Eksperimen membandingkan **TF-IDF** dengan **multilingual E5-small** pada 30 lowongan MagangHub, 10 profil sintetis, dan 300 penilaian relevansi. Kedua model memakai input teks, daftar lowongan, dan aturan pendidikan yang sama.

| Metode | Precision@5 | Recall@5 | Hasil relevan di lima besar |
| --- | ---: | ---: | ---: |
| TF-IDF | 62% | 71,92% | 31 |
| Multilingual E5-small | 64% | 72,92% | 32 |

Kenaikan berasal dari satu profil administrasi. Untuk profil Java dan Android, kedua metode menempatkan satu-satunya lowongan relevan di posisi pertama. Versi web memakai TF-IDF. Hasil E5 menunjukkan kenaikan pada sampel ini dan masih perlu diuji dengan profil yang lebih beragam.

`Precision@5` membagi jumlah hasil relevan dengan lima. `Recall@5` mengukur proporsi lowongan berlabel relevan yang masuk lima besar. Keduanya dirata-ratakan per profil. CSV historis digunakan untuk eksperimen yang bisa diulang, sementara aplikasi web memakai sumber live.

- [Notebook TF-IDF](notebooks/01-baseline.ipynb)
- [Notebook perbandingan E5](notebooks/02-evaluasi-embedding-e5.ipynb)
- [Hasil evaluasi per profil](reports/02-perbandingan-e5.csv)
- [Dataset dan label](data)

Untuk menjalankan kedua notebook di VS Code, pilih interpreter `.venv` sebagai kernel dan klik **Run All**. Siapkan dependensi E5 terlebih dahulu melalui perintah berikut. Pemakaian pertama mengunduh model ONNX dan tokenizer sekitar 487 MB, lalu eksperimen berjalan di CPU. [Model E5 di Hugging Face](https://huggingface.co/intfloat/multilingual-e5-small)

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-e5.txt
```

## Teknologi dan struktur

| Bagian | Lokasi | Teknologi |
| --- | --- | --- |
| Form profil, hasil, dan perbandingan | [app/](app) | Next.js, React, TypeScript, CSS, Lucide |
| API dan integrasi sumber | [api.py](api.py), [live_jobs.py](live_jobs.py) | FastAPI, HTTPX, pandas |
| Pencocokan dan eksperimen | [baseline.py](baseline.py), [embedding_e5.py](embedding_e5.py) | scikit-learn, ONNX Runtime, Tokenizers |
| Pengujian | [tests/](tests) | unittest dan respons API tiruan |

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
npm run build
```

Tipografi menggunakan DM Sans dan Instrument Serif. [Lisensi DM Sans](public/fonts/DM-Sans-OFL.txt) · [Lisensi Instrument Serif](public/fonts/Instrument-Serif-OFL.txt)
