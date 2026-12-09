import { ArrowUpRight, Star } from "lucide-react";
import type { ReactNode } from "react";

export type Rekomendasi = {
  id: string;
  judul: string;
  organisasi: string;
  kota: string;
  istilah_cocok: string[];
  status_pendidikan: string;
  catatan_syarat: string;
  status_pendaftaran: string;
  sumber_url: string;
  sumber: string;
  ringkasan_tugas?: string;
  skill_relevan?: string;
  jenjang?: string;
  program_studi?: string;
};

export function TautanLowongan({ lowongan }: { lowongan: Rekomendasi }) {
  if (!lowongan.sumber_url) return null;
  return (
    <a className="source-link" href={lowongan.sumber_url} target="_blank" rel="noreferrer"
      aria-label={`Buka sumber ${lowongan.judul} di ${lowongan.organisasi} (tab baru)`}>
      Buka sumber <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}

const kriteria: { label: string; tampilkan: (lowongan: Rekomendasi) => ReactNode }[] = [
  { label: "Ringkasan pekerjaan", tampilkan: (lowongan) => lowongan.ringkasan_tugas || "Perlu dicek di sumber" },
  {
    label: "Kecocokan profil",
    tampilkan: (lowongan) => lowongan.istilah_cocok.join(", ") || "Perlu ditinjau",
  },
  { label: "Skill di lowongan", tampilkan: (lowongan) => lowongan.skill_relevan?.replaceAll("|", ", ") || "Perlu dicek di sumber" },
  {
    label: "Syarat lowongan",
    tampilkan: (lowongan) => lowongan.sumber === "Input manual" ? (lowongan.catatan_syarat || "Belum diisi") : (
      <>
        <p>{lowongan.jenjang?.replaceAll("|", ", ") || "Perlu dicek di sumber"}</p>
        <p className="comparison-meta">{lowongan.status_pendidikan}</p>
        {lowongan.program_studi && (
          <details>
            <summary>Lihat program studi</summary>
            <p>{lowongan.program_studi.replaceAll("|", ", ")}</p>
          </details>
        )}
        {lowongan.catatan_syarat && <p className="comparison-meta">{lowongan.catatan_syarat}</p>}
      </>
    ),
  },
  { label: "Lokasi", tampilkan: (lowongan) => lowongan.kota || "Perlu dicek di sumber" },
  {
    label: "Pendaftaran",
    tampilkan: (lowongan) => (
      <>
        <p className="comparison-meta">{lowongan.sumber}</p>
        <p className="comparison-status">{lowongan.status_pendaftaran.replaceAll("_", " ") || "Perlu verifikasi"}</p>
        {lowongan.sumber_url ? <TautanLowongan lowongan={lowongan} /> : <p className="comparison-meta">Tautan belum diisi</p>}
      </>
    ),
  },
];

export function PerbandinganLowongan({ pilihan, utama, onPilihUtama }: {
  pilihan: Rekomendasi[];
  utama: string | null;
  onPilihUtama: (id: string) => void;
}) {
  return (
    <>
      <p className="comparison-scroll-hint">Geser tabel untuk melihat semua pilihan.</p>
      <div className="comparison-scroll" role="region" aria-labelledby="judul-perbandingan" tabIndex={0}>
        <table className="comparison-table" aria-labelledby="judul-perbandingan">
          <thead>
            <tr>
              <th scope="col">Aspek</th>
              {pilihan.map((lowongan) => (
                <th scope="col" key={lowongan.id} data-utama={utama === lowongan.id}>
                  <span className="comparison-job-title">{lowongan.judul}</span>
                  <span className="comparison-company">{lowongan.organisasi}</span>
                  <button className="pick-favorite" type="button" aria-pressed={utama === lowongan.id}
                    aria-label={`Pilihan utama ${lowongan.judul} di ${lowongan.organisasi}`}
                    onClick={() => onPilihUtama(lowongan.id)}>
                    <Star size={15} aria-hidden="true" /> Pilihan utama
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kriteria.map(({ label, tampilkan }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {pilihan.map((lowongan) => <td key={lowongan.id}>{tampilkan(lowongan)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
