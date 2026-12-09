import { X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { lowonganKosong, tautanManual, type LowonganManual } from "./lowongan-manual";

export function FormLowonganManual({ lowongan, onSimpan, onHapus, onTutup }: {
  lowongan?: LowonganManual;
  onSimpan: (lowongan: LowonganManual) => void;
  onHapus: (id: string) => void;
  onTutup: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inputPosisi = useRef<HTMLInputElement>(null);
  const [pesan, setPesan] = useState("");
  const isian = lowongan ?? lowonganKosong;

  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
    inputPosisi.current?.focus();
  }, []);

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const baca = (kolom: string) => String(data.get(kolom) ?? "").trim();
    const judul = baca("judul");
    const organisasi = baca("organisasi");
    const sumber = tautanManual(baca("sumber_url"));

    if (!judul || !organisasi) {
      setPesan("Isi posisi dan perusahaan.");
      return;
    }
    if (sumber === null) {
      setPesan("Masukkan tautan yang diawali https:// atau http://.");
      return;
    }

    onSimpan({
      id: lowongan?.id ?? `manual-${crypto.randomUUID()}`,
      judul,
      organisasi,
      kota: baca("kota"),
      ringkasan_tugas: baca("ringkasan_tugas"),
      skill_relevan: baca("skill_relevan"),
      catatan_syarat: baca("catatan_syarat"),
      sumber_url: sumber,
    });
    dialog.current?.close();
  }

  function hapus(id: string) {
    dialog.current?.close();
    onHapus(id);
  }

  return (
    <dialog className="manual-dialog" ref={dialog} aria-labelledby="judul-editor" onClose={onTutup}>
      <div className="manual-dialog-heading">
        <h2 id="judul-editor">{lowongan ? "Edit lowongan" : "Tambah lowongan manual"}</h2>
        <button className="manual-close" type="button" aria-label="Tutup formulir" onClick={() => dialog.current?.close()}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <p>Salin detail dari iklan lowongan yang ingin kamu bandingkan.</p>
      <form onSubmit={simpan} className="fields manual-fields">
        <div className="field-row equal-fields">
          <label>Posisi <span className="optional">Wajib</span>
            <input ref={inputPosisi} name="judul" required maxLength={120} defaultValue={isian.judul} placeholder="Mis. Data Analyst Intern" />
          </label>
          <label>Perusahaan <span className="optional">Wajib</span>
            <input name="organisasi" required maxLength={120} defaultValue={isian.organisasi} placeholder="Nama perusahaan" />
          </label>
        </div>
        <div className="field-row equal-fields">
          <label>Lokasi
            <input name="kota" maxLength={120} defaultValue={isian.kota} placeholder="Mis. Jakarta atau Remote" />
          </label>
          <label>Skill yang diminta
            <input name="skill_relevan" maxLength={500} defaultValue={isian.skill_relevan} placeholder="Pisahkan dengan koma" />
          </label>
        </div>
        <label>Tugas atau deskripsi
          <textarea name="ringkasan_tugas" rows={3} maxLength={1600} defaultValue={isian.ringkasan_tugas} />
        </label>
        <label>Syarat lowongan
          <textarea name="catatan_syarat" rows={2} maxLength={600} defaultValue={isian.catatan_syarat} />
        </label>
        <label>Tautan sumber
          <input name="sumber_url" type="url" maxLength={2048} defaultValue={isian.sumber_url} placeholder="https://…" />
        </label>
        {pesan && <p className="form-error" role="alert">{pesan}</p>}
        <div className="manual-dialog-actions">
          {lowongan && <button className="manual-delete" type="button" onClick={() => hapus(lowongan.id)}>Hapus lowongan</button>}
          <button className="example-button" type="button" onClick={() => dialog.current?.close()}>Batal</button>
          <button className="primary-button" type="submit">Simpan lowongan</button>
        </div>
      </form>
    </dialog>
  );
}
