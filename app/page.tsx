"use client";

import { ArrowDownRight, ArrowLeft, ArrowRight, Check, Columns2, ListFilter, LoaderCircle, MapPin, Plus, Search, Star, UserRound } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormLowonganManual } from "./form-lowongan-manual";
import { bacaSimpanan, keRekomendasiManual, kunciLowonganManual, simpananKosong, type LowonganManual, type SimpananLowongan } from "./lowongan-manual";
import { PerbandinganLowongan, TautanLowongan, type Rekomendasi } from "./perbandingan-lowongan";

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

const batasPerbandingan = 3;
const formatWaktu = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
});

function fokusPerbandingan(judul: HTMLHeadingElement | null) {
  judul?.focus({ preventScroll: true });
  judul?.scrollIntoView({ block: "start" });
}

type HasilPencarian = {
  rekomendasi: Rekomendasi[];
  jumlah_lowongan: number;
  sumber_aktif: string[];
  sumber_gagal: string[];
  dicari_pada: string;
};

export default function PencariMagang() {
  const [profil, setProfil] = useState(profilKosong);
  const [hasil, setHasil] = useState<HasilPencarian | null>(null);
  const [pesan, setPesan] = useState("");
  const [mencari, setMencari] = useState(false);
  const [pilihan, setPilihan] = useState<string[]>([]);
  const [perbandinganTerbuka, setPerbandinganTerbuka] = useState(false);
  const [simpanan, setSimpanan] = useState(simpananKosong);
  const [gagalSimpan, setGagalSimpan] = useState(false);
  const [editorManual, setEditorManual] = useState<{ lowongan?: LowonganManual } | null>(null);
  const bagianHasil = useRef<HTMLElement>(null);
  const tombolTambah = useRef<HTMLButtonElement>(null);
  const tombolPerbandingan = useRef<HTMLButtonElement>(null);
  const judulPerbandingan = useRef<HTMLHeadingElement>(null);

  const rekomendasi = hasil?.rekomendasi ?? [];
  const manual = simpanan.lowongan.map((item) => keRekomendasiManual(item, profil.skill));
  const kandidat = [...manual, ...rekomendasi];
  const lowonganDipilih = pilihan.flatMap((id) => kandidat.find((lowongan) => lowongan.id === id) ?? []);
  const bisaMemilih = kandidat.length >= 2;
  const pilihanPenuh = pilihan.length === batasPerbandingan;
  const petunjukPilihan = kandidat.length === 2 ? "Pilih dua lowongan" : "Pilih 2–3 lowongan";

  useEffect(() => {
    try {
      setSimpanan(bacaSimpanan(window.localStorage.getItem(kunciLowonganManual)));
    } catch {
      setGagalSimpan(true);
    }
  }, []);

  useEffect(() => {
    if (perbandinganTerbuka) fokusPerbandingan(judulPerbandingan.current);
  }, [perbandinganTerbuka]);

  function simpanDiBrowser(data: SimpananLowongan) {
    setSimpanan(data);
    try {
      window.localStorage.setItem(kunciLowonganManual, JSON.stringify(data));
      setGagalSimpan(false);
    } catch {
      setGagalSimpan(true);
    }
  }

  function simpanManual(lowongan: LowonganManual) {
    const ada = simpanan.lowongan.some((item) => item.id === lowongan.id);
    const daftar = ada
      ? simpanan.lowongan.map((item) => item.id === lowongan.id ? lowongan : item)
      : [...simpanan.lowongan, lowongan];
    simpanDiBrowser({ ...simpanan, lowongan: daftar });
  }

  function hapusManual(id: string) {
    simpanDiBrowser({
      lowongan: simpanan.lowongan.filter((item) => item.id !== id),
      utama: simpanan.utama === id ? null : simpanan.utama,
    });
    if (pilihan.includes(id) && pilihan.length === 2) setPerbandinganTerbuka(false);
    setPilihan((sebelumnya) => sebelumnya.filter((item) => item !== id));
    tombolTambah.current?.focus();
  }

  function ubahPilihanUtama(id: string) {
    simpanDiBrowser({ ...simpanan, utama: simpanan.utama === id ? null : id });
  }

  function ubahPilihan(id: string) {
    if (pilihan.includes(id)) {
      setPilihan(pilihan.filter((item) => item !== id));
      if (pilihan.length === 2) setPerbandinganTerbuka(false);
    } else if (!pilihanPenuh) {
      setPilihan([...pilihan, id]);
    }
  }

  function bukaPerbandingan() {
    setPerbandinganTerbuka(true);
    fokusPerbandingan(judulPerbandingan.current);
  }

  function kembaliKeHasil() {
    setPerbandinganTerbuka(false);
    tombolPerbandingan.current?.focus();
  }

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
    setPilihan((sebelumnya) => sebelumnya.filter((id) => id.startsWith("manual-")));
    setPerbandinganTerbuka(false);
    try {
      const respons = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilDipakai),
        signal: AbortSignal.timeout(12000),
      });
      if (!respons.ok) {
        if (respons.status === 422 || respons.status === 503) {
          const galat = await respons.json();
          setPesan(typeof galat.detail === "string" ? galat.detail : "Periksa kembali isian profilmu.");
          return;
        }
        throw new Error("Layanan rekomendasi gagal merespons");
      }
      const hasilBaru: HasilPencarian = await respons.json();
      if (!hasilBaru.dicari_pada) {
        setPesan("API masih memakai versi lama. Mulai ulang npm run dev untuk mengaktifkan pencarian live.");
        return;
      }
      setHasil(hasilBaru);
      bagianHasil.current?.scrollIntoView({ block: "start" });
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
      <header className="site-header" id="awal">
        <div className="site-shell header-row">
          <a className="brand" href="#awal">
            <span className="brand-mark"><Image src="/wsm-logo.webp" alt="" width={92} height={92} unoptimized /></span>
            <span>Work Skill <span className="brand-accent">Match</span></span>
          </a>
          <nav className="site-nav" aria-label="Navigasi utama">
            <a href="#profil-magang">Profil</a>
            <a href="#hasil-magang">Rekomendasi <ArrowDownRight size={16} aria-hidden="true" /></a>
          </nav>
        </div>
      </header>

      <main className="site-shell">
        <section className="intro" aria-labelledby="judul-utama">
          <div className="intro-copy">
            <h1 id="judul-utama">Cari magang yang <em>cocok denganmu.</em></h1>
            <p>Cari lowongan dari situs karier sesuai skill dan pengalamanmu. Bandingkan tugas dan syaratnya sebelum memilih.</p>
            <div className="intro-actions">
              <a className="intro-link" href="#profil-magang">Isi profil <ArrowDownRight size={18} aria-hidden="true" /></a>
              <button className="example-button" type="button" disabled={mencari} onClick={cobaContoh}>
                Coba profil contoh <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="intro-visual">
            <Image src="/career-editorial.webp" alt="" fill preload unoptimized
              sizes="(max-width: 780px) 100vw, (max-width: 1320px) 48vw, 590px" />
          </div>
        </section>

        <div className="workspace">
          <section className="profile-panel" id="profil-magang" aria-labelledby="judul-profil">
            <div className="profile-heading">
              <span className="panel-mark"><UserRound size={19} strokeWidth={1.8} aria-hidden="true" /></span>
              <h2 id="judul-profil">Profil kamu</h2>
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
                      maxLength={120} placeholder="Mis. Data Analyst" />
                  </label>
                  <label>
                    Kota pilihan <span className="optional">Opsional</span>
                    <input value={profil.kota_preferensi} onChange={(event) => ubahProfil("kota_preferensi", event.target.value)}
                      maxLength={120} placeholder="Mis. Pekanbaru" />
                  </label>
                </div>

                <button className="primary-button" type="submit">
                  {mencari ? <LoaderCircle className="busy-icon" size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
                  {mencari ? "Mencari magang…" : "Cari magang"}
                  <ArrowRight className="button-arrow" size={18} aria-hidden="true" />
                </button>
              </fieldset>
              {pesan && <p className="form-error" role="alert">{pesan}</p>}
            </form>
          </section>

          <section className="results-panel" id="hasil-magang" ref={bagianHasil} aria-labelledby="judul-hasil" aria-busy={mencari}>
            <div className="results-heading">
              <span className="panel-mark"><ListFilter size={19} strokeWidth={1.8} aria-hidden="true" /></span>
              <div>
                <h2 id="judul-hasil">Rekomendasi magang</h2>
                {hasil && (
                  <div className="results-meta" role="status">
                    <p>{hasil.rekomendasi.length} rekomendasi dari {hasil.jumlah_lowongan} lowongan yang ditemukan</p>
                    <p>Sumber merespons {hasil.sumber_aktif.join(" · ")}</p>
                    <p>Dicari pukul <time dateTime={hasil.dicari_pada}>{formatWaktu.format(new Date(hasil.dicari_pada))} WIB</time></p>
                    {hasil.sumber_gagal.length > 0 && <p className="needs-check">Sumber tidak merespons {hasil.sumber_gagal.join(", ")}</p>}
                  </div>
                )}
              </div>
              <button className="manual-entry-action" type="button" ref={tombolTambah} onClick={() => setEditorManual({})}>
                <Plus size={17} aria-hidden="true" /> Tambah lowongan
              </button>
            </div>

            {gagalSimpan && <p className="catalog-note" role="status">Penyimpanan browser tidak tersedia. Perubahan hanya bertahan selama halaman ini terbuka.</p>}
            {bisaMemilih && (
              <div className="compare-toolbar">
                <p role="status">
                  {pilihan.length > 0 ? `${pilihan.length} lowongan dipilih` : petunjukPilihan}
                  {pilihanPenuh && " · batas tercapai"}
                </p>
                <button type="button" ref={tombolPerbandingan} className="compare-action"
                  onClick={bukaPerbandingan} disabled={lowonganDipilih.length < 2} aria-expanded={perbandinganTerbuka}>
                  <Columns2 size={17} aria-hidden="true" /> Bandingkan pilihan
                </button>
              </div>
            )}
            {manual.length > 0 && (
              <section className="manual-results" aria-labelledby="judul-lowongan-manual">
                <h3 className="result-subheading" id="judul-lowongan-manual">Lowongan saya</h3>
                <ul className="job-list">
                  {manual.map((lowongan, index) => (
                    <KartuLowongan key={lowongan.id} lowongan={lowongan} dipilih={pilihan.includes(lowongan.id)}
                      utama={simpanan.utama === lowongan.id} pilihanPenuh={pilihanPenuh}
                      onEdit={() => setEditorManual({ lowongan: simpanan.lowongan[index] })}
                      onBandingkan={bisaMemilih ? ubahPilihan : undefined} />
                  ))}
                </ul>
              </section>
            )}
            {rekomendasi.length ? (
              <>
                <h3 className={manual.length > 0 ? "result-subheading" : "sr-only"}>Lowongan dari pencarian live</h3>
                <ol className="job-list">
                  {rekomendasi.map((lowongan) => (
                    <KartuLowongan key={lowongan.id} lowongan={lowongan} dipilih={pilihan.includes(lowongan.id)}
                      utama={simpanan.utama === lowongan.id} pilihanPenuh={pilihanPenuh}
                      onBandingkan={bisaMemilih ? ubahPilihan : undefined} />
                  ))}
                </ol>
                <p className="catalog-note">Cek status pendaftaran dan syarat lengkap pada sumber tiap lowongan.</p>
              </>
            ) : (manual.length === 0 || mencari || hasil) && (
              <div className="empty-state" role="status">
                <span className="empty-mark">
                  {mencari ? <LoaderCircle className="busy-icon" size={28} aria-hidden="true" /> : <Search size={28} strokeWidth={1.7} aria-hidden="true" />}
                </span>
                <h3>{mencari ? "Mencari lowongan live" : hasil ? "Belum ada kecocokan" : "Mulai dari profilmu"}</h3>
                <p>{mencari
                  ? "Mengambil lowongan dari sumber dan mencocokkannya dengan profilmu."
                  : hasil
                    ? "Coba perluas kota pilihan atau gunakan kata kunci bidang yang lebih umum."
                    : "Isi profil untuk mencari magang, atau tambahkan lowongan yang sudah kamu temukan."}</p>
              </div>
            )}
          </section>
        </div>
        {perbandinganTerbuka && (
          <section className="comparison" aria-labelledby="judul-perbandingan" data-pilihan={lowonganDipilih.length}>
            <div className="comparison-heading">
              <h2 id="judul-perbandingan" ref={judulPerbandingan} tabIndex={-1}>Bandingkan lowongan</h2>
              <button type="button" className="back-to-results" onClick={kembaliKeHasil}>
                <ArrowLeft size={16} aria-hidden="true" /> Kembali ke hasil
              </button>
            </div>
            <PerbandinganLowongan pilihan={lowonganDipilih} utama={simpanan.utama} onPilihUtama={ubahPilihanUtama} />
          </section>
        )}
      </main>
      {editorManual && (
        <FormLowonganManual lowongan={editorManual.lowongan} onSimpan={simpanManual} onHapus={hapusManual}
          onTutup={() => setEditorManual(null)} />
      )}
    </>
  );
}

function KartuLowongan({ lowongan, dipilih, utama, pilihanPenuh, onBandingkan, onEdit }: {
  lowongan: Rekomendasi;
  dipilih: boolean;
  utama: boolean;
  pilihanPenuh: boolean;
  onBandingkan?: (id: string) => void;
  onEdit?: () => void;
}) {
  const perluDicek = lowongan.status_pendidikan === "Perlu dicek";
  return (
    <li className={dipilih ? "job-card job-selected" : "job-card"}>
      <div className="job-heading">
        <div>
          <h4>{lowongan.judul}</h4>
          <p>{lowongan.organisasi}{lowongan.sumber && <> · {lowongan.sumber}</>}</p>
          {utama && <span className="job-favorite"><Star size={14} aria-hidden="true" /> Pilihan utama</span>}
        </div>
        {lowongan.kota && <span className="job-location"><MapPin size={15} aria-hidden="true" /> {lowongan.kota}</span>}
      </div>
      {lowongan.ringkasan_tugas && <p className="job-tasks">{lowongan.ringkasan_tugas}</p>}
      <div className="match-details">
        <p>Kecocokan profil</p>
        {lowongan.istilah_cocok.length > 0 ? (
          <ul className="match-terms">
            {lowongan.istilah_cocok.map((istilah) => <li key={istilah}>{istilah}</li>)}
          </ul>
        ) : <p className="match-empty">Belum ada skill yang cocok dari profilmu.</p>}
      </div>
      {perluDicek && lowongan.catatan_syarat && <p className="job-note">{lowongan.catatan_syarat}</p>}
      <div className="job-footer">
        <span className={perluDicek ? "education needs-check" : "education"}>
          {onEdit ? "Status perlu dicek" : perluDicek ? "Pendidikan perlu dicek" : lowongan.status_pendidikan}
        </span>
        <div className="job-actions">
          <TautanLowongan lowongan={lowongan} />
          {onEdit && <button className="source-link" type="button" aria-label={`Edit ${lowongan.judul} di ${lowongan.organisasi}`} onClick={onEdit}>Edit</button>}
          {onBandingkan && (
            <button className="compare-toggle" type="button" aria-pressed={dipilih}
              aria-label={`Bandingkan ${lowongan.judul} di ${lowongan.organisasi}`}
              disabled={pilihanPenuh && !dipilih} onClick={() => onBandingkan(lowongan.id)}>
              {dipilih ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
              Bandingkan
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
