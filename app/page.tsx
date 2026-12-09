"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, BriefcaseBusiness, Compass, MapPin, Search } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

const profilKosong = {
  program_studi: "",
  jenjang: "",
  skill: "",
  pengalaman: "",
  minat: "",
  kota_preferensi: "",
};

const profilContoh = {
  program_studi: "Teknik Informatika",
  jenjang: "S1",
  skill: "SQL, Power BI, Microsoft Excel",
  pengalaman: "Mengolah data layanan dan membuat dashboard SLA serta laporan KPI.",
  minat: "Data",
  kota_preferensi: "",
};

type Rekomendasi = {
  id: string;
  judul: string;
  organisasi: string;
  kota: string;
  istilah_cocok: string[];
  status_pendidikan: string;
  catatan_syarat: string;
  status_pendaftaran: string;
  sumber_url: string;
};

type HasilPencarian = {
  rekomendasi: Rekomendasi[];
  jumlah_lowongan: number;
};

export default function PencariMagang() {
  const [profil, setProfil] = useState(profilKosong);
  const [hasil, setHasil] = useState<HasilPencarian | null>(null);
  const [pesan, setPesan] = useState("");
  const [mencari, setMencari] = useState(false);
  const bagianHasil = useRef<HTMLElement>(null);

  function ubahProfil(kolom: keyof typeof profilKosong, nilai: string) {
    setProfil((sebelumnya) => ({ ...sebelumnya, [kolom]: nilai }));
  }

  async function cari(profilDipakai: typeof profilKosong) {
    setPesan("");
    if (![profilDipakai.skill, profilDipakai.pengalaman, profilDipakai.minat].some((nilai) => nilai.trim())) {
      setPesan("Isi setidaknya satu skill, pengalaman, atau bidang minat.");
      return;
    }

    setMencari(true);
    setHasil(null);
    try {
      const respons = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilDipakai),
        signal: AbortSignal.timeout(12000),
      });
      if (!respons.ok) {
        if (respons.status === 422) {
          const galat = await respons.json();
          setPesan(typeof galat.detail === "string" ? galat.detail : "Periksa kembali isian profilmu.");
          return;
        }
        throw new Error("Layanan rekomendasi gagal merespons");
      }
      setHasil(await respons.json());
      if (window.matchMedia("(max-width: 780px)").matches) {
        bagianHasil.current?.scrollIntoView({ block: "start" });
      }
    } catch {
      setPesan("Layanan rekomendasi belum merespons. Pastikan FastAPI berjalan dari npm run dev, lalu coba lagi.");
    } finally {
      setMencari(false);
    }
  }

  function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void cari(profil);
  }

  function cobaContoh() {
    setProfil(profilContoh);
    void cari(profilContoh);
  }

  return (
    <>
      <header className="site-header">
        <div className="site-shell brand">
          <span className="brand-mark"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
          <span>Work Skill Match</span>
        </div>
      </header>

      <main className="site-shell">
        <section className="intro" aria-labelledby="judul-utama">
          <div className="intro-copy">
            <h1 id="judul-utama">Temukan magang yang cocok dengan <em>skill kamu.</em></h1>
            <p>Ceritakan sedikit tentang dirimu. Lihat posisi yang relevan dan alasan kenapa layak kamu pertimbangkan.</p>
          </div>
          <div className="intro-art" aria-hidden="true">
            <div className="compass-grid" />
            <Compass className="compass" strokeWidth={1.1} />
          </div>
        </section>

        <div className="workspace">
          <section className="profile-panel" aria-labelledby="judul-profil">
            <div className="profile-heading">
              <h2 id="judul-profil">Profil kamu</h2>
              <button className="example-button" type="button" disabled={mencari} onClick={cobaContoh}>
                Coba profil contoh <ArrowDownRight size={15} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={kirim}>
              <fieldset disabled={mencari} className="fields">
                <div className="field-row">
                  <label>
                    Jurusan
                    <input value={profil.program_studi} onChange={(event) => ubahProfil("program_studi", event.target.value)}
                      maxLength={120} placeholder="Mis. Teknik Informatika" />
                  </label>
                  <label>
                    Jenjang
                    <select value={profil.jenjang} onChange={(event) => ubahProfil("jenjang", event.target.value)}>
                      <option value="">Pilih jenjang</option>
                      <option value="D1">D1</option>
                      <option value="D2">D2</option>
                      <option value="D3">D3</option>
                      <option value="D4">D4</option>
                      <option value="S1">S1</option>
                      <option value="S2">S2</option>
                      <option value="Profesi">Profesi</option>
                    </select>
                  </label>
                </div>

                <label>
                  Skill
                  <input value={profil.skill} onChange={(event) => ubahProfil("skill", event.target.value)}
                    maxLength={600} placeholder="Mis. SQL, Power BI, Excel" aria-describedby="petunjuk-skill" />
                  <span className="field-hint" id="petunjuk-skill">Pisahkan setiap skill dengan koma.</span>
                </label>

                <label>
                  Pengalaman atau proyek
                  <textarea value={profil.pengalaman} onChange={(event) => ubahProfil("pengalaman", event.target.value)}
                    maxLength={1200} rows={3} placeholder="Mis. Membuat dashboard untuk memantau SLA layanan" />
                </label>

                <div className="field-row equal-fields">
                  <label>
                    Bidang minat <span className="optional">Opsional</span>
                    <input value={profil.minat} onChange={(event) => ubahProfil("minat", event.target.value)}
                      maxLength={120} placeholder="Mis. Data" />
                  </label>
                  <label>
                    Kota pilihan <span className="optional">Opsional</span>
                    <input value={profil.kota_preferensi} onChange={(event) => ubahProfil("kota_preferensi", event.target.value)}
                      maxLength={120} placeholder="Mis. Pekanbaru" />
                  </label>
                </div>

                <button className="primary-button" type="submit">
                  <Search size={18} aria-hidden="true" />
                  {mencari ? "Mencari magang…" : "Cari magang"}
                  <ArrowRight className="button-arrow" size={18} aria-hidden="true" />
                </button>
              </fieldset>
              {pesan && <p className="form-error" role="alert">{pesan}</p>}
            </form>
          </section>

          <section className="results-panel" ref={bagianHasil} aria-labelledby="judul-hasil" aria-busy={mencari}>
            <div className="results-heading">
              <h2 id="judul-hasil">Rekomendasi magang</h2>
              {hasil && <p role="status">{hasil.rekomendasi.length} rekomendasi dari {hasil.jumlah_lowongan} lowongan contoh</p>}
            </div>

            {hasil?.rekomendasi.length ? (
              <>
                <ol className="job-list">
                  {hasil.rekomendasi.map((lowongan) => <KartuLowongan key={lowongan.id} lowongan={lowongan} />)}
                </ol>
                <p className="catalog-note">Cek status pendaftaran dan syarat lengkap pada sumber tiap lowongan.</p>
              </>
            ) : (
              <div className="empty-state">
                <span className="empty-mark"><Search size={26} aria-hidden="true" /></span>
                <h3>{mencari ? "Mencocokkan profilmu" : hasil ? "Belum ada kecocokan" : "Mulai dari profilmu"}</h3>
                <p>{mencari
                  ? "Kami sedang mencocokkan skill dan pengalamanmu dengan katalog."
                  : hasil
                    ? "Coba tambahkan skill atau pengalaman lain, lalu cari lagi."
                    : "Isi profil atau coba profil contoh untuk melihat rekomendasi di sini."}</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

function KartuLowongan({ lowongan }: { lowongan: Rekomendasi }) {
  const perluDicek = lowongan.status_pendidikan === "Perlu dicek";
  return (
    <li className="job-card">
      <div className="job-heading">
        <div>
          <h3>{lowongan.judul}</h3>
          <p>{lowongan.organisasi}</p>
        </div>
        <span className="job-location"><MapPin size={15} aria-hidden="true" /> {lowongan.kota}</span>
      </div>
      <div className="match-details">
        <p>Istilah yang cocok</p>
        <ul className="match-terms">
          {lowongan.istilah_cocok.map((istilah) => <li key={istilah}>{istilah}</li>)}
        </ul>
      </div>
      {perluDicek && lowongan.catatan_syarat && <p className="job-note">{lowongan.catatan_syarat}</p>}
      <div className="job-footer">
        <span className={perluDicek ? "education needs-check" : "education"}>
          {perluDicek ? "Pendidikan perlu dicek" : lowongan.status_pendidikan}
        </span>
        <a href={lowongan.sumber_url} target="_blank" rel="noreferrer" aria-label={`Buka sumber ${lowongan.judul} (tab baru)`}>
          Buka sumber <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}
