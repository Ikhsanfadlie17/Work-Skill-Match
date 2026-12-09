import unittest

from httpx import ASGITransport, AsyncClient

from api import app


class RecommendationApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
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
        hasil = payload["rekomendasi"]
        self.assertGreater(payload["jumlah_lowongan"], 0)
        self.assertGreater(len(hasil), 0)
        self.assertLessEqual(len(hasil), 5)
        self.assertEqual(
            [row["skor"] for row in hasil],
            sorted((row["skor"] for row in hasil), reverse=True),
        )
        for lowongan in hasil:
            self.assertIn("https://maganghub.kemnaker.go.id/", lowongan["sumber_url"])
            self.assertTrue(lowongan["istilah_cocok"])
            self.assertEqual(lowongan["status_pendaftaran"], "perlu_verifikasi")

    async def test_blank_profile_is_rejected(self):
        response = await self.client.post("/recommendations", json={"skill": " ", "jenjang": "S1"})
        self.assertEqual(response.status_code, 422)

    async def test_no_match_is_a_successful_empty_result(self):
        response = await self.client.post("/recommendations", json={"skill": "zxqvnevermatch"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["rekomendasi"], [])
