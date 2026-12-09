import type { Rekomendasi } from "./perbandingan-lowongan";

export const kunciLowonganManual = "work-skill-match:lowongan:v1";

export const lowonganKosong = {
  judul: "",
  organisasi: "",
  kota: "",
  ringkasan_tugas: "",
  skill_relevan: "",
  catatan_syarat: "",
  sumber_url: "",
};

export type DetailLowonganManual = typeof lowonganKosong;
export type LowonganManual = DetailLowonganManual & { id: string };
export type SimpananLowongan = { lowongan: LowonganManual[]; utama: string | null };
export const simpananKosong: SimpananLowongan = { lowongan: [], utama: null };

export function tautanManual(tautan: string) {
  if (!tautan) return "";
  try {
    const alamat = new URL(tautan);
    if (["http:", "https:"].includes(alamat.protocol) && alamat.hostname && !alamat.username && !alamat.password) {
      return alamat.href;
    }
  } catch {
    return null;
  }
  return null;
}

function dataManualValid(item: unknown): item is LowonganManual {
  if (!item || typeof item !== "object") return false;
  const row = item as Partial<LowonganManual>;
  const kolom = Object.keys(lowonganKosong) as (keyof DetailLowonganManual)[];
  return typeof row.id === "string" && row.id.startsWith("manual-")
    && kolom.every((nama) => typeof row[nama] === "string");
}

export function bacaSimpanan(raw: string | null): SimpananLowongan {
  try {
    const data = JSON.parse(raw ?? "null");
    return {
      lowongan: Array.isArray(data?.lowongan) ? data.lowongan.filter(dataManualValid) : [],
      utama: typeof data?.utama === "string" ? data.utama : null,
    };
  } catch {
    return simpananKosong;
  }
}

function daftarSkill(nilai: string) {
  return nilai.split(/[,|\r\n]+/).map((skill) => skill.trim()).filter(Boolean);
}

export function keRekomendasiManual(lowongan: LowonganManual, skillProfil: string): Rekomendasi {
  const skill = new Set(daftarSkill(skillProfil).map((item) => item.toLowerCase()));
  const skillLowongan = daftarSkill(lowongan.skill_relevan);
  return {
    ...lowongan,
    skill_relevan: skillLowongan.join("|"),
    istilah_cocok: [...new Set(skillLowongan.filter((item) => skill.has(item.toLowerCase())))].slice(0, 6),
    status_pendidikan: "Perlu dicek",
    status_pendaftaran: "perlu_verifikasi",
    sumber_url: tautanManual(lowongan.sumber_url) ?? "",
    sumber: "Input manual",
  };
}
