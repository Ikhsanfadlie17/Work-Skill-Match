import asyncio
from dataclasses import dataclass
from hashlib import sha256
from html import unescape
import os
import re
from textwrap import shorten
from urllib.parse import quote, urlsplit

import httpx


_MAGANG = re.compile(r"\b(?:magang|pemagangan|intern(?:s|ships?)?|prakerin|pkl)\b", re.IGNORECASE)
_LOKASI_ID = re.compile(
    r"\b(?:indonesia|jakarta|bekasi|bandung|tangerang|depok|bogor|surabaya|yogyakarta|"
    r"semarang|medan|pekanbaru|batam|bali|denpasar|malang|makassar|palembang|cikarang|karawang)\b",
    re.IGNORECASE,
)
_TUGAS = re.compile(
    r"^(?:key |job |your )?(?:responsibilities|what you(?:['’]ll| will) do|"
    r"tanggung jawab|tugas(?: utama)?)\s*:?$",
    re.IGNORECASE,
)


@dataclass
class HasilLive:
    lowongan: list[dict[str, str]]
    sumber_aktif: list[str]
    sumber_gagal: list[str]


def _teks(value):
    return value.strip() if isinstance(value, str) else ""


def _isi(value):
    return value if isinstance(value, dict) else {}


def _baris(value):
    if not isinstance(value, list):
        raise ValueError("Format daftar lowongan berubah.")
    return [item for item in value if isinstance(item, dict)]


def _teks_bersih(value):
    text = unescape(_teks(value))
    text = re.sub(r"</(?:p|li|div|h[1-6])\s*>|<br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    return [clean for line in text.splitlines() if (clean := " ".join(unescape(line).split()).strip("-• "))]


def _lokasi_indonesia(value, negara=""):
    if negara and negara.casefold() not in {"id", "indonesia"}:
        return ""
    return "; ".join(
        lokasi for part in _teks(value).split(";")
        if (lokasi := part.strip()) and (negara.casefold() in {"id", "indonesia"} or _LOKASI_ID.search(lokasi))
    )


def _tautan(value):
    raw = _teks(value)
    try:
        url = urlsplit(raw)
        if url.scheme == "https" and url.hostname and not url.username and not re.search(r"[\s\\]", raw):
            return url._replace(fragment="").geturl()
    except ValueError:
        pass
    return ""


def _lowongan(*, judul, organisasi, kota, deskripsi, tautan, sumber, jenis="", tugas=""):
    judul, organisasi, kota, link = _teks(judul), _teks(organisasi), _teks(kota), _tautan(tautan)
    if not judul or not link or not _MAGANG.search(f"{judul} {_teks(jenis)}"):
        return None

    baris = _teks_bersih(deskripsi)
    baris_tugas = _teks_bersih(tugas)
    if not baris_tugas:
        awal = next((i + 1 for i, line in enumerate(baris) if _TUGAS.fullmatch(line)), None)
        if awal is None:
            baris_tugas = [line for line in baris if len(line) >= 35 and not line.endswith("?")][:2] or baris[:2]
        else:
            baris_tugas = baris[awal:awal + 2]

    return {
        "id": sha256(link.encode("utf-8")).hexdigest()[:20],
        "judul": judul,
        "organisasi": organisasi or "Perusahaan belum dicantumkan",
        "kota": kota,
        "bidang": "",
        "ringkasan_tugas": shorten(" ".join(baris_tugas), width=330, placeholder="…"),
        "teks_pencocokan": " ".join(baris_tugas + baris)[:10000],
        "skill_relevan": "",
        "jenjang": "",
        "program_studi": "",
        "catatan_syarat": "",
        "status_pendaftaran": "perlu_verifikasi",
        "sumber_url": link,
        "sumber": sumber,
    }


async def _json(client, method, url, **kwargs):
    async with asyncio.timeout(7):
        respons = await client.request(method, url, **kwargs)
        respons.raise_for_status()
        return respons.json()


async def _greenhouse(client, board, perusahaan):
    data = await _json(client, "GET", f"https://boards-api.greenhouse.io/v1/boards/{board}/jobs",
                       params={"content": "true"})
    lowongan = []
    for row in _baris(_isi(data).get("jobs")):
        kota = _lokasi_indonesia(_isi(row.get("location")).get("name"))
        if kota:
            departemen = " ".join(_teks(item.get("name")) for item in _baris(row.get("departments") or []))
            lowongan.append(_lowongan(
                judul=row.get("title"), organisasi=perusahaan, kota=kota, deskripsi=row.get("content"),
                tautan=row.get("absolute_url"), sumber="Situs karier", jenis=departemen,
            ))
    return lowongan


async def _goto(client):
    data = await _json(client, "GET", "https://api.lever.co/v0/postings/GoToGroup", params={"mode": "json"})
    lowongan = []
    for row in _baris(data):
        kategori = _isi(row.get("categories"))
        kota = _lokasi_indonesia(kategori.get("location"), _teks(row.get("country")))
        if kota:
            sections = _baris(row.get("lists") or [])
            body = row.get("descriptionBodyPlain") or row.get("descriptionPlain")
            deskripsi = "\n".join([_teks(body), *(
                f"{_teks(section.get('text'))}\n{_teks(section.get('content'))}" for section in sections
            )])
            lowongan.append(_lowongan(
                judul=row.get("text"), organisasi="GoTo Group", kota=kota, deskripsi=deskripsi,
                tautan=row.get("hostedUrl"), sumber="Situs karier", jenis=kategori.get("commitment"),
            ))
    return lowongan


async def _jooble(client, key, keywords, kota):
    data = await _json(client, "POST", f"https://id.jooble.org/api/{quote(key, safe='')}",
                       json={"keywords": keywords, "location": kota or "Indonesia"})
    return [_lowongan(
        judul=row.get("title"), organisasi=row.get("company"), kota=row.get("location"), deskripsi=row.get("snippet"),
        tautan=row.get("link"), sumber="Jooble", jenis=row.get("type"),
    ) for row in _baris(_isi(data).get("jobs"))]


async def _serpapi(client, key, keywords, kota):
    data = await _json(client, "GET", "https://serpapi.com/search.json", params={
        "engine": "google_jobs", "q": f"{keywords} {kota or 'Indonesia'}", "gl": "id", "hl": "id", "api_key": key,
    })
    data = _isi(data)
    if "jobs_results" not in data and _isi(data.get("search_metadata")).get("status") != "Success":
        raise ValueError("Google Jobs tidak mengembalikan daftar lowongan.")

    lowongan = []
    for row in _baris(data.get("jobs_results", [])):
        pilihan = _baris(row.get("apply_options") or [])
        tautan = next((link for item in pilihan if (link := _tautan(item.get("link")))), row.get("share_link"))
        sorotan = _baris(row.get("job_highlights") or [])
        tugas = "\n".join(
            item for bagian in sorotan if _TUGAS.fullmatch(_teks(bagian.get("title")))
            for item in (bagian.get("items") or [])[:2] if isinstance(item, str)
        )
        lowongan.append(_lowongan(
            judul=row.get("title"), organisasi=row.get("company_name"), kota=row.get("location"),
            deskripsi=row.get("description"), tautan=tautan, sumber="Google Jobs (SerpApi)", tugas=tugas,
            jenis=_isi(row.get("detected_extensions")).get("schedule_type"),
        ))
    return lowongan


def _kata(value):
    return tuple(dict.fromkeys(re.findall(r"\w+", value.casefold())))


async def cari_lowongan_live(profil, *, transport=None):
    minat = _teks(profil.get("minat"))
    kota = _teks(profil.get("kota_preferensi"))
    keywords = f"magang {minat}".strip()

    async with httpx.AsyncClient(transport=transport, timeout=5) as client:
        sumber = {
            "GoTo Group": _goto(client),
            "aCommerce": _greenhouse(client, "acommerce", "aCommerce"),
            "StraitsX": _greenhouse(client, "straitsx", "StraitsX"),
        }
        if key_jooble := os.getenv("JOOBLE_API_KEY", "").strip():
            sumber["Jooble"] = _jooble(client, key_jooble, keywords, kota)
        if key_serpapi := os.getenv("SERPAPI_API_KEY", "").strip():
            sumber["Google Jobs (SerpApi)"] = _serpapi(client, key_serpapi, keywords, kota)
        tanggapan = await asyncio.gather(*sumber.values(), return_exceptions=True)

    hasil = HasilLive([], [], [])
    id_dilihat, posisi_dilihat = set(), set()
    for nama, respons in zip(sumber, tanggapan, strict=True):
        if isinstance(respons, BaseException):
            hasil.sumber_gagal.append(nama)
            continue
        hasil.sumber_aktif.append(nama)
        for row in respons:
            if row is None or (kota and " ".join(_kata(kota)) not in " ".join(_kata(row["kota"]))):
                continue
            lokasi = tuple(part for part in _kata(row["kota"]) if part != "indonesia")
            posisi = (_kata(row["judul"]), _kata(row["organisasi"]), lokasi)
            if row["id"] in id_dilihat or posisi in posisi_dilihat:
                continue
            id_dilihat.add(row["id"])
            posisi_dilihat.add(posisi)
            hasil.lowongan.append(row)

    return hasil
