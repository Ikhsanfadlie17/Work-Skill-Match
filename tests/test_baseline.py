import unittest
from itertools import product
from pathlib import Path

import pandas as pd

from baseline import format_evaluasi, rekomendasikan, status_pendidikan


class DatasetTest(unittest.TestCase):
    def test_setiap_pasangan_profil_dan_lowongan_punya_satu_label(self):
        data = Path(__file__).resolve().parents[1] / "data"
        lowongan = pd.read_csv(data / "lowongan.csv", dtype=str, keep_default_na=False)
        profil = pd.read_csv(data / "profil-uji.csv", dtype=str, keep_default_na=False)
        label = pd.read_csv(data / "relevansi.csv", dtype=str, keep_default_na=False)
        self.assertTrue(lowongan["id"].is_unique)
        self.assertTrue(lowongan["sumber_url"].is_unique)
        self.assertTrue(profil["id"].is_unique)
        pasangan = list(zip(label["profil_id"], label["lowongan_id"]))
        self.assertCountEqual(pasangan, product(profil["id"], lowongan["id"]))
        self.assertTrue(label["relevan"].isin(["0", "1"]).all())


class BaselineTest(unittest.TestCase):
    def setUp(self):
        self.profil = {
            "jenjang": "S1",
            "program_studi": "Teknik Informatika",
            "skill": "SQL|Power BI",
            "pengalaman": "Membuat dashboard",
        }
        self.lowongan = {
            "id": "data-1",
            "judul": "Data Analyst",
            "organisasi": "Contoh Data",
            "kota": "Pekanbaru",
            "bidang": "Data",
            "jenjang": "S1",
            "program_studi": "Teknik Informatika",
            "konflik_jenjang": "0",
            "ringkasan_tugas": "Membuat dashboard laporan",
            "skill_relevan": "SQL|Power BI",
            "catatan_syarat": "",
            "status_pendaftaran": "perlu_verifikasi",
            "sumber_url": "https://example.com/data-1",
        }

    def test_diploma_mencakup_d3(self):
        self.assertEqual(
            status_pendidikan({**self.profil, "jenjang": "D3"}, {**self.lowongan, "jenjang": "Diploma"}),
            "Sesuai dengan data pendidikan",
        )

    def test_jenjang_yang_jelas_berbeda_dikeluarkan(self):
        self.assertEqual(
            status_pendidikan(self.profil, {**self.lowongan, "jenjang": "D3"}),
            "Jenjang tidak sesuai",
        )

    def test_konflik_pada_sumber_perlu_dicek(self):
        self.assertEqual(
            status_pendidikan(self.profil, {**self.lowongan, "jenjang": "D3", "konflik_jenjang": "1"}),
            "Perlu dicek",
        )

    def test_jenjang_pengguna_yang_kosong_perlu_dicek(self):
        self.assertEqual(
            status_pendidikan({**self.profil, "jenjang": ""}, self.lowongan),
            "Perlu dicek",
        )

    def test_jurusan_baru_masih_bisa_diperiksa(self):
        profil = {**self.profil, "program_studi": "Sains Data"}
        hasil = rekomendasikan(profil, pd.DataFrame([self.lowongan]))
        self.assertEqual(hasil[0]["status_pendidikan"], "Perlu dicek")

    def test_hasil_menampilkan_bukti_dan_mengabaikan_skor_nol(self):
        katalog = pd.DataFrame([
            {**self.lowongan, "id": "desain", "judul": "Desainer", "bidang": "Desain", "ringkasan_tugas": "Desain grafis", "skill_relevan": "Figma"},
            self.lowongan,
            {**self.lowongan, "id": "jenjang-berbeda", "jenjang": "D3"},
        ])
        hasil = rekomendasikan(self.profil, katalog)
        self.assertEqual([row["id"] for row in hasil], ["data-1"])
        self.assertIn("sql", hasil[0]["istilah_cocok"])
        self.assertEqual(hasil[0]["sumber_url"], self.lowongan["sumber_url"])

    def test_profil_tanpa_teks_pencocokan_mengembalikan_daftar_kosong(self):
        profil = {"jenjang": "S1", "program_studi": "Teknik Informatika"}
        self.assertEqual(rekomendasikan(profil, pd.DataFrame([self.lowongan])), [])

    def test_precision_at_five_memakai_penyebut_lima(self):
        hasil = [{"id": "data-1", "status_pendidikan": "Perlu dicek"}]
        metrik = format_evaluasi(hasil, {"data-1"})
        self.assertEqual(metrik, {
            "precision_at_5": 0.2,
            "hasil_ditampilkan": 1,
            "hasil_relevan": 1,
            "perlu_dicek": 1,
        })
