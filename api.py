import re
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from baseline import rekomendasikan


class Profil(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    program_studi: str = Field(default="", max_length=120)
    jenjang: str = Field(default="", max_length=24)
    skill: str = Field(default="", max_length=600)
    pengalaman: str = Field(default="", max_length=1200)
    minat: str = Field(default="", max_length=120)
    kota_preferensi: str = Field(default="", max_length=120)


katalog = pd.read_csv(
    Path(__file__).parent / "data" / "lowongan.csv",
    dtype=str,
    keep_default_na=False,
)
app = FastAPI(title="Work Skill Match")


@app.post("/recommendations")
def cari_lowongan(profil: Profil):
    data = profil.model_dump()
    data["skill"] = "|".join(
        item.strip() for item in re.split(r"[,|\n]", profil.skill) if item.strip()
    )
    if not any(re.search(r"\w", data[field]) for field in ("skill", "pengalaman", "minat")):
        raise HTTPException(422, detail="Isi setidaknya satu skill, pengalaman, atau bidang minat.")

    return {"rekomendasi": rekomendasikan(data, katalog), "jumlah_lowongan": len(katalog)}
