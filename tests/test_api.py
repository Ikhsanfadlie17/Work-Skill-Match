import unittest
from datetime import datetime
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from api import app
from live_jobs import HasilLive


LOWONGAN_UJI = {
    "id": "lowongan-uji", "judul": "Data Intern", "organisasi": "Contoh", "kota": "Jakarta",
    "bidang": "Data", "ringkasan_tugas": "Membantu analisis dan pelaporan.",
    "teks_pencocokan": "Membantu analisis SQL, Power BI, Microsoft Excel, dan pelaporan dashboard SLA.",
    "skill_relevan": "", "jenjang": "", "program_studi": "", "catatan_syarat": "",
    "status_pendaftaran": "perlu_verifikasi", "sumber_url": "https://example.com/jobs/1", "sumber": "Situs karier",
}


class RecommendationApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        provider = patch("api.cari_lowongan_live", return_value=HasilLive([LOWONGAN_UJI], ["Contoh"], ["Jooble"]))
        self.live = provider.start()
        self.addCleanup(provider.stop)
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)

    async def test_manual_profile_returns_ranked_results_with_provenance(self):
        response = await self.client.post("/recommendations", json={
            "program_studi": "Teknik Informatika",
            "jenjang": "S1",
            "skill": "SQL, Power BI, Microsoft Excel",
            "pengalaman": "Membuat dashboard SLA",
        })

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["sumber_aktif"], ["Contoh"])
        self.assertEqual(payload["sumber_gagal"], ["Jooble"])
        self.assertIsNotNone(datetime.fromisoformat(payload["dicari_pada"]).tzinfo)
        hasil = payload["rekomendasi"]
        self.assertGreater(payload["jumlah_lowongan"], 0)
        self.assertGreater(len(hasil), 0)
        self.assertLessEqual(len(hasil), 5)
        self.assertEqual(
            [row["skor"] for row in hasil],
            sorted((row["skor"] for row in hasil), reverse=True),
        )
        for lowongan in hasil:
            self.assertEqual(lowongan["sumber_url"], LOWONGAN_UJI["sumber_url"])
            self.assertTrue(lowongan["istilah_cocok"])
            self.assertEqual(lowongan["status_pendaftaran"], "perlu_verifikasi")

    async def test_blank_profile_is_rejected(self):
        response = await self.client.post("/recommendations", json={"skill": " ", "jenjang": "S1"})
        self.assertEqual(response.status_code, 422)
        self.live.assert_not_awaited()

    async def test_comparison_returns_the_summary_and_leaves_unknown_requirements_blank(self):
        response = await self.client.post("/recommendations", json={
            "jenjang": "S1",
            "skill": "SQL",
        })
        self.assertEqual(response.status_code, 200)
        hasil, = response.json()["rekomendasi"]

        self.assertEqual(hasil["ringkasan_tugas"], LOWONGAN_UJI["ringkasan_tugas"])
        self.assertEqual(hasil["sumber"], "Situs karier")
        self.assertEqual(hasil["jenjang"], "")
        self.assertEqual(hasil["status_pendidikan"], "Perlu dicek")

    async def test_no_match_is_a_successful_empty_result(self):
        response = await self.client.post("/recommendations", json={"skill": "zxqvnevermatch"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["rekomendasi"], [])

    async def test_total_outage_is_reported_without_returning_offline_jobs(self):
        self.live.return_value = HasilLive([], [], ["Contoh"])
        response = await self.client.post("/recommendations", json={"skill": "SQL"})
        self.assertEqual(response.status_code, 503)
