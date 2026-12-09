import numpy as np

from baseline import status_pendidikan, teks_profil, urutkan_rekomendasi


MODEL_ID = "intfloat/multilingual-e5-small"
MODEL_REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"


def _pool_normalisasi(hidden, attention_mask):
    mask = attention_mask[:, :, None].astype(hidden.dtype)
    rata_rata = (hidden * mask).sum(axis=1) / mask.sum(axis=1).clip(min=1)
    norma = np.linalg.norm(rata_rata, axis=1, keepdims=True)
    return rata_rata / norma.clip(min=np.finfo(rata_rata.dtype).eps)


class E5Embedding:
    def __init__(self):
        from huggingface_hub import hf_hub_download
        from onnxruntime import InferenceSession
        from tokenizers import Tokenizer

        versi = {"revision": MODEL_REVISION, "token": False}
        file_tokenizer = hf_hub_download(MODEL_ID, "tokenizer.json", **versi)
        file_model = hf_hub_download(MODEL_ID, "onnx/model.onnx", **versi)

        self.tokenizer = Tokenizer.from_file(file_tokenizer)
        self.tokenizer.enable_truncation(max_length=512)
        self.tokenizer.enable_padding(pad_id=self.tokenizer.token_to_id("<pad>"), pad_token="<pad>")
        self.sesi = InferenceSession(file_model, providers=["CPUExecutionProvider"])

    def encode(self, teks, *, peran):
        batch = self.tokenizer.encode_batch([f"{peran}: {item}" for item in teks])
        input_model = {
            "input_ids": np.array([item.ids for item in batch], dtype=np.int64),
            "attention_mask": np.array([item.attention_mask for item in batch], dtype=np.int64),
            "token_type_ids": np.array([item.type_ids for item in batch], dtype=np.int64),
        }
        input_sesi = {tensor.name: input_model[tensor.name] for tensor in self.sesi.get_inputs()}
        hidden, = self.sesi.run(["last_hidden_state"], input_sesi)
        return _pool_normalisasi(hidden, input_model["attention_mask"])


def peringkat_e5(profil, katalog, skor):
    if not teks_profil(profil).strip():
        return []

    hasil = []
    for lowongan, kemiripan in zip(katalog.to_dict("records"), skor, strict=True):
        status = status_pendidikan(profil, lowongan)
        if status != "Jenjang tidak sesuai":
            hasil.append({
                "id": lowongan["id"],
                "judul": lowongan["judul"],
                "kota": lowongan["kota"],
                "skor": float(kemiripan),
                "status_pendidikan": status,
            })

    return urutkan_rekomendasi(hasil, profil)
