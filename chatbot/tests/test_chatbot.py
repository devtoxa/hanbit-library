"""Ollama가 켜져 있어야 한다. 검색은 실제 임베딩 모델로, 답변 생성은 가짜 모델로 확인한다."""

import sys
from datetime import date, timedelta
from pathlib import Path

import ollama
import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

import anthropic  # noqa: E402
import httpx2  # noqa: E402

import assistant  # noqa: E402
import llm  # noqa: E402
from retriever import Retriever  # noqa: E402

retriever = Retriever(ollama.Client(), "bge-m3", ROOT / "docs")
BOOKS = [{"title": "데미안", "author": "헤르만 헤세", "availableCopies": 2}]


@pytest.fixture
def ask(monkeypatch):
    """질문하고 (답변, 출처, 모델이 받은 글)을 돌려준다."""
    due = (date.today() + timedelta(days=3)).isoformat()

    def spring(path, headers=None):
        if path == "/api/books":
            return BOOKS
        assert headers == {"Authorization": "Bearer mine"}
        return [{"title": "데미안", "dueDate": due}]

    monkeypatch.setattr(assistant, "spring_get", spring)

    def run(question, authorization=None):
        prompts = [None]

        def generate(system, messages):
            prompts.append(messages[-1]["content"])
            return "답변"

        return *assistant.answer(generate, retriever, question, [], authorization), prompts[-1]

    return run


@pytest.mark.parametrize("question, expected", [
    ("대여 기간은 며칠이야?", "대여 권수와 기간"),
    ("책 더 오래 보고 싶은데", "연장"),
    ("연체하면 어떻게 돼?", "연체"),
    ("커피 마셔도 돼?", "열람실"),
    ("몇 시에 문 열어?", "운영 시간"),
])
def test_뜻이_맞는_안내문을_찾아_모델에게_준다(ask, question, expected):
    text, sources, prompt = ask(question)
    assert text == "답변"
    assert sources[0].endswith(expected)
    assert sources[0] in prompt


def test_도서_질문에는_실시간_재고를_준다(ask):
    assert "지금 2권 대여 가능" in ask("데미안 빌릴 수 있어?")[2]


@pytest.mark.parametrize("question", ["내가 빌린 책 반납일은?", "지금 몇 권 빌렸지?"])
def test_내_대여는_모델_없이_본인_토큰으로_조회해_답한다(ask, question):
    text, _, prompt = ask(question, "Bearer mine")
    assert "3일 남음" in text
    assert prompt is None
    assert "로그인" in ask(question)[0]


def test_관련_자료가_없으면_모델을_부르지_않는다(ask):
    assert ask("오늘 날씨 어때?") == (assistant.NO_FACTS, [], None)


def claude(monkeypatch, status, body):
    """실제 SDK에 가짜 Claude 서버 응답을 연결한다. (비용이 들지 않음)"""
    transport = httpx2.MockTransport(lambda request: httpx2.Response(status, json=body))
    monkeypatch.setattr(llm, "claude_client", anthropic.Anthropic(
        api_key="test", max_retries=0, http_client=anthropic.DefaultHttpxClient(transport=transport)))
    return llm.ask_claude("안내", [{"role": "user", "content": "질문"}])


def test_Claude를_고르면_Claude가_답한다(monkeypatch):
    assert claude(monkeypatch, 200, {
        "id": "msg_test", "type": "message", "role": "assistant", "model": "claude-opus-5-5",
        "content": [{"type": "text", "text": "답변"}], "stop_reason": "end_turn", "stop_sequence": None,
        "usage": {"input_tokens": 1, "output_tokens": 1}}) == "답변"


def test_Claude_키가_틀리면_이유를_알려준다(monkeypatch):
    with pytest.raises(llm.ModelUnavailable, match="키가 올바르지"):
        claude(monkeypatch, 401, {"type": "error", "error": {"type": "authentication_error", "message": "x"}})
