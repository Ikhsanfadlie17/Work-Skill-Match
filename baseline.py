from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def _jenjang_set(teks):
    padanan = {"sarjana": "s1", "diploma 3": "d3", "diploma 4": "d4"}
    jenjang = {padanan.get(item, item) for item in _pilihan(teks)}
    if "diploma" in jenjang:
        jenjang.update({"d1", "d2", "d3", "d4"})
    return jenjang


def _pilihan(teks):
    return {" ".join(item.casefold().split()) for item in teks.split("|") if item.strip()}


def status_pendidikan(profil, lowongan):
    jenjang_profil = _jenjang_set(profil.get("jenjang", ""))
    jenjang_lowongan = _jenjang_set(lowongan["jenjang"])
    if lowongan.get("konflik_jenjang") == "1" or not (jenjang_profil and jenjang_lowongan):
        return "Perlu dicek"
    if not jenjang_profil & jenjang_lowongan:
        return "Jenjang tidak sesuai"

    studi_profil = _pilihan(profil.get("program_studi", ""))
    studi_lowongan = _pilihan(lowongan["program_studi"])
    if not studi_profil & studi_lowongan:
        return "Perlu dicek"
    return "Sesuai dengan data pendidikan"


def rekomendasikan(profil, katalog):
    teks_profil = " ".join(profil.get(kolom, "") for kolom in ("skill", "pengalaman", "minat"))
    if katalog.empty or not teks_profil.strip():
        return []

    kolom_teks = ["judul", "bidang", "ringkasan_tugas", "skill_relevan"]
    teks_lowongan = katalog[kolom_teks].agg(" ".join, axis=1)
    if not teks_lowongan.str.contains(r"\w").any():
        return []

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), token_pattern=r"(?u)\b\w[\w+#]*")
    vektor_lowongan = vectorizer.fit_transform(teks_lowongan)
    vektor_profil = vectorizer.transform([teks_profil])
    skor = cosine_similarity(vektor_profil, vektor_lowongan)[0]
    istilah = vectorizer.get_feature_names_out()
    kota_preferensi = _pilihan(profil.get("kota_preferensi", ""))
    skill_profil = _pilihan(profil.get("skill", ""))

    hasil = []
    for posisi, lowongan in enumerate(katalog.to_dict("records")):
        status = status_pendidikan(profil, lowongan)
        if skor[posisi] <= 0 or status == "Jenjang tidak sesuai":
            continue

        istilah_cocok = sorted(skill_profil & _pilihan(lowongan["skill_relevan"]))[:4]
        if not istilah_cocok:
            kontribusi = vektor_profil.multiply(vektor_lowongan[posisi]).tocsr()
            indeks_istilah = sorted(
                zip(kontribusi.indices, kontribusi.data),
                key=lambda item: (-item[1], istilah[item[0]]),
            )[:4]
            istilah_cocok = [istilah[indeks] for indeks, _ in indeks_istilah]
        hasil.append({
            "id": lowongan["id"],
            "judul": lowongan["judul"],
            "organisasi": lowongan["organisasi"],
            "kota": lowongan["kota"],
            "skor": float(skor[posisi]),
            "istilah_cocok": istilah_cocok,
            "status_pendidikan": status,
            "catatan_syarat": lowongan["catatan_syarat"],
            "status_pendaftaran": lowongan["status_pendaftaran"],
            "sumber_url": lowongan["sumber_url"],
        })

    hasil.sort(key=lambda row: (
        -row["skor"],
        not bool(_pilihan(row["kota"]) & kota_preferensi),
        row["id"],
    ))
    return hasil[:5]


def format_evaluasi(hasil, id_relevan):
    lima_teratas = hasil[:5]
    jumlah_relevan = sum(row["id"] in id_relevan for row in lima_teratas)
    return {
        "precision_at_5": jumlah_relevan / 5,
        "hasil_ditampilkan": len(lima_teratas),
        "hasil_relevan": jumlah_relevan,
        "perlu_dicek": sum(row["status_pendidikan"] == "Perlu dicek" for row in lima_teratas),
    }
