from threading import Lock

from sentence_transformers import SentenceTransformer

from app.core.config import settings


class EmbeddingService:

    def __init__(self):

        self.model = SentenceTransformer(
            settings.EMBEDDING_MODEL
        )

        # The tokenizer is not safe to use from several threads at once,
        # and requests run this in a thread pool.
        self._lock = Lock()

    def generate_embeddings(self, texts: list[str]):

        with self._lock:
            embeddings = self.model.encode(
                texts,
                normalize_embeddings=True
            )

        return embeddings.tolist()


embedding_service = EmbeddingService()
