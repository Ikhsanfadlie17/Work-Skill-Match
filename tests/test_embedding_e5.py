import unittest

import numpy as np
import pandas as pd

from embedding_e5 import _pool_normalisasi, peringkat_e5


class EmbeddingE5Test(unittest.TestCase):
    def test_pooling_mengabaikan_padding_dan_menormalkan_vektor(self):
        hidden = np.array([[[3, 0], [0, 4], [99, 99]]], dtype=np.float32)
        mask = np.array([[1, 1, 0]], dtype=np.int64)
        np.testing.assert_allclose(_pool_normalisasi(hidden, mask), [[0.6, 0.8]])

    def test_peringkat_memakai_jenjang_dan_preferensi_kota(self):
        profil = {"jenjang": "S1", "skill": "Python", "kota_preferensi": "Bandung"}
        katalog = pd.DataFrame([
            {"id": "a", "judul": "Data", "kota": "Medan", "jenjang": "S1", "program_studi": ""},
            {"id": "b", "judul": "Riset", "kota": "Bandung", "jenjang": "S1", "program_studi": ""},
            {"id": "c", "judul": "Admin", "kota": "Bandung", "jenjang": "D3", "program_studi": ""},
        ])
        hasil = peringkat_e5(profil, katalog, [0.7, 0.7, 0.95])

        self.assertEqual([row["id"] for row in hasil], ["b", "a"])
        self.assertEqual(hasil[0]["status_pendidikan"], "Perlu dicek")
        self.assertEqual(peringkat_e5({"jenjang": "S1"}, katalog, [0.7, 0.7, 0.95]), [])
