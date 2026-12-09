import json
import os
import unittest
from unittest.mock import patch

import httpx

from live_jobs import cari_lowongan_live


class SourceTest(unittest.IsolatedAsyncioTestCase):
    async def test_public_and_configured_sources_are_merged_without_duplicates(self):
        def respond(request):
            host = request.url.host
            if host == "api.lever.co":
                return httpx.Response(200, json=[{
                    "id": "a", "text": "Data Intern", "country": "ID",
                    "categories": {"location": "Jakarta"},
                    "descriptionPlain": "Help the team review SQL queries and reports.",
                    "hostedUrl": "https://jobs.lever.co/GoToGroup/a",
                }, {
                    "text": "Internal Auditor", "country": "ID", "categories": {"location": "Jakarta"},
                    "hostedUrl": "https://jobs.lever.co/GoToGroup/b",
                }])
            if host == "id.jooble.org":
                self.assertEqual(json.loads(request.content), {"keywords": "magang Data", "location": "Jakarta"})
                return httpx.Response(200, json={"jobs": [{
                    "id": 1, "title": "Data Intern", "company": "GoTo Group", "location": "Jakarta, Indonesia",
                    "snippet": "Support SQL reporting.", "link": "https://id.jooble.org/jdp/1",
                }, {
                    "id": 2, "title": "BI Intern", "company": "Example", "location": "Jakarta",
                    "snippet": "Prepare Power BI dashboards.", "link": "https://id.jooble.org/jdp/2",
                }]})
            if host == "serpapi.com":
                self.assertEqual(request.url.params["gl"], "id")
                self.assertNotIn("private project", str(request.url))
                return httpx.Response(200, json={"jobs_results": [{
                    "title": "Analytics Internship", "company_name": "Example Labs", "location": "Jakarta",
                    "description": "About the team. Work with SQL and Python.",
                    "job_highlights": [{"title": "Responsibilities", "items": ["Create weekly data reports."]}],
                    "apply_options": [{"link": "https://example.com/apply/3"}],
                }]})
            if "/acommerce/" in request.url.path:
                return httpx.Response(503, json={"error": "unavailable"})
            return httpx.Response(200, json={"jobs": [{
                "title": "Data Internship", "location": {"name": "Singapore"},
                "absolute_url": "https://job-boards.greenhouse.io/straitsx/jobs/4",
            }]})

        profil = {"minat": "Data", "kota_preferensi": "Jakarta", "pengalaman": "private project"}
        with patch.dict(os.environ, {"JOOBLE_API_KEY": "example-jooble", "SERPAPI_API_KEY": "example-serpapi"}):
            hasil = await cari_lowongan_live(profil, transport=httpx.MockTransport(respond))

        self.assertEqual([row["judul"] for row in hasil.lowongan], ["Data Intern", "BI Intern", "Analytics Internship"])
        self.assertEqual(hasil.lowongan[-1]["ringkasan_tugas"], "Create weekly data reports.")
        self.assertEqual(hasil.sumber_gagal, ["aCommerce"])
        self.assertIn("Jooble", hasil.sumber_aktif)
        self.assertIn("Google Jobs (SerpApi)", hasil.sumber_aktif)

    async def test_public_feeds_work_without_keys_and_validate_location_and_links(self):
        def respond(request):
            self.assertIn(request.url.host, {"api.lever.co", "boards-api.greenhouse.io"})
            if request.url.host == "api.lever.co":
                return httpx.Response(200, json=[])
            if "/acommerce/" not in request.url.path:
                return httpx.Response(200, json={"jobs": []})
            return httpx.Response(200, json={"jobs": [{
                "title": "Operations Intern", "location": {"name": "Jakarta, Indonesia; Singapore"},
                "content": "&lt;p&gt;Responsibilities&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Update order reports.&lt;/li&gt;&lt;/ul&gt;",
                "absolute_url": "https://job-boards.greenhouse.io/acommerce/jobs/4",
            }, {
                "title": "Test Intern", "location": {"name": "Jakarta, Indonesia"},
                "absolute_url": "javascript:alert(1)",
            }]})

        with patch.dict(os.environ, {"JOOBLE_API_KEY": "", "SERPAPI_API_KEY": ""}):
            hasil = await cari_lowongan_live({}, transport=httpx.MockTransport(respond))

        self.assertEqual(len(hasil.lowongan), 1)
        self.assertEqual(hasil.lowongan[0]["kota"], "Jakarta, Indonesia")
        self.assertEqual(hasil.lowongan[0]["ringkasan_tugas"], "Update order reports.")
        self.assertEqual(hasil.sumber_gagal, [])
