"""docs 폴더의 안내문을 임베딩 벡터로 바꿔 질문과 뜻이 가까운 단락을 찾는다."""

from dataclasses import dataclass
from functools import cached_property
from pathlib import Path

import numpy as np
import ollama


@dataclass(frozen=True)
class Passage:
    source: str  # "문서 제목 > 단락 제목"
    text: str


def load_passages(folder: Path) -> list[Passage]:
    """'# 문서 제목' 아래의 '## 단락'마다 하나씩 나눈다."""
    passages = []
    for path in sorted(folder.glob("*.md")):
        head, *sections = path.read_text(encoding="utf-8").split("\n## ")
        document = head.strip().removeprefix("# ")
        for section in sections:
            heading, _, body = section.partition("\n")
            passages.append(Passage(f"{document} > {heading.strip()}", body.strip()))
    return passages


class Retriever:
    def __init__(self, client: ollama.Client, model: str, folder: Path):
        self.client = client
        self.model = model
        self.passages = load_passages(folder)

    def embed(self, texts: list[str]) -> np.ndarray:
        vectors = np.array(self.client.embed(model=self.model, input=texts).embeddings)
        return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)

    @cached_property
    def vectors(self) -> np.ndarray:
        """첫 질문 때 한 번만 계산한다."""
        return self.embed([f"{p.source}\n{p.text}" for p in self.passages])

    def search(self, query: str, limit: int = 3, at_least: float = 0.45) -> list[Passage]:
        """관련도가 at_least보다 낮거나 1등과 차이가 큰 단락은 뺀다."""
        scores = self.vectors @ self.embed([query])[0]
        cutoff = max(at_least, scores.max() - 0.12)
        best = scores.argsort()[::-1][:limit]
        return [self.passages[i] for i in best if scores[i] >= cutoff]

    def similarity(self, query: str, examples: list[str]) -> float:
        """질문이 예시 문장들과 얼마나 비슷한지 (가장 비슷한 예시 기준)."""
        question, *others = self.embed([query, *examples])
        return float(max(np.dot(other, question) for other in others))
