import re
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from baseline import rekomendasikan
from live_jobs import cari_lowongan_live


class Profil(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    program_studi: str = Field(default="", max_length=120)
    jenjang: str = Field(default="", max_length=24)
    skill: str = Field(default="", max_length=600)
    pengalaman: str = Field(default="", max_length=1200)
    minat: str = Field(default="", max_length=120)
    kota_preferensi: str = Field(default="", max_length=120)


load_dotenv(Path(__file__).with_name(".env.local"))
app = FastAPI(title="Work Skill Match")


@app.post("/recommendations")
async def cari_lowongan(profil: Profil):
    data = profil.model_dump()
    data["skill"] = "|".join(
        item.strip() for item in re.split(r"[,|\n]", profil.skill) if item.strip()
    )
    if not any(re.search(r"\w", data[field]) for field in ("skill", "pengalaman", "minat")):
        raise HTTPException(422, detail="Isi setidaknya satu skill, pengalaman, atau bidang minat.")

    live = await cari_lowongan_live(data)
    if not live.sumber_aktif:
        raise HTTPException(503, detail="Sumber lowongan live belum merespons. Coba lagi sebentar.")

    katalog = pd.DataFrame([
        {**row, "ringkasan_tugas": row["teks_pencocokan"]} for row in live.lowongan
    ])
    detail = {row["id"]: row for row in live.lowongan}
    kolom_detail = ("ringkasan_tugas", "skill_relevan", "jenjang", "program_studi", "sumber")
    rekomendasi = []
    for row in rekomendasikan(data, katalog):
        rekomendasi.append({**row, **{kolom: detail[row["id"]][kolom] for kolom in kolom_detail}})
    return {
        "rekomendasi": rekomendasi,
        "jumlah_lowongan": len(live.lowongan),
        "sumber_aktif": live.sumber_aktif,
        "sumber_gagal": live.sumber_gagal,
        "dicari_pada": datetime.now(timezone.utc).isoformat(),
    }
