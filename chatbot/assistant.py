"""질문을 세 갈래로 처리한다.

1. 내 대여 질문: Spring에서 조회해 코드가 바로 답한다. (날짜를 틀리면 안 되므로 모델을 쓰지 않음)
2. 안내/도서 질문: 안내문과 도서 정보를 찾아 선택한 언어 모델이 문장으로 답한다. (RAG)
3. 관련 자료가 없는 질문: 지어내지 않도록 모델을 부르지 않고 정해진 문장으로 답한다.
"""

import os
import re
from collections.abc import Callable
from datetime import date

import httpx

from retriever import Retriever

SPRING_URL = os.getenv("SPRING_URL", "http://127.0.0.1:8080")

SYSTEM = "당신은 한빛 도서관의 안내 도우미입니다. 한국어 존댓말로 짧게 답합니다."
# 작은 모델은 마지막에 읽은 지시를 가장 잘 따르므로 규칙을 질문 뒤에 둔다.
PROMPT = """[자료]
{facts}

[질문]
{question}

자료를 보고 사서처럼 한두 문장으로 답하세요. 자료에 나오지 않는 것은 지어내지 말고 도서관에 문의하라고 하세요."""

NO_FACTS = "안내 자료에서 답을 찾지 못했습니다. 대여, 반납, 회원가입, 운영 시간이나 책 제목으로 물어봐 주세요."

MY_LOAN_EXAMPLES = ["내가 빌린 책이 뭐야?", "내가 빌린 책 반납일이 언제야?", "반납일까지 며칠 남았어?",
                    "내 대여 목록 보여줘", "나 지금 연체 중이야?"]
ASKS_RULE = re.compile("어떻게|면")  # "연체하면 어떻게 돼?"는 내 대여가 아니라 규칙을 묻는 질문


def spring_get(path: str, **options):
    response = httpx.get(SPRING_URL + path, timeout=10, **options)
    response.raise_for_status()
    return response.json()


def asks_my_loans(retriever: Retriever, question: str) -> bool:
    return not ASKS_RULE.search(question) and retriever.similarity(question, MY_LOAN_EXAMPLES) >= 0.8


def my_loans(authorization: str | None) -> str:
    if authorization is None:
        return "로그인하시면 빌린 책과 반납일을 알려드리겠습니다."
    loans = spring_get("/api/loans/me", headers={"Authorization": authorization})
    if not loans:
        return "지금 빌린 책이 없습니다."
    lines = [f"지금 {len(loans)}권을 빌리셨습니다."]
    for loan in loans:
        due = date.fromisoformat(loan["dueDate"])
        days = (due - date.today()).days
        state = f"{days}일 남음" if days > 0 else "오늘 반납" if days == 0 else f"{-days}일 연체"
        lines.append(f"'{loan['title']}': {due.month}월 {due.day}일까지 ({state})")
    return "\n".join(lines)


def find_books(question: str) -> list[str]:
    """질문에 제목이나 저자 이름이 나온 책의 현재 대여 가능 권수."""
    asked = question.replace(" ", "")
    return [
        f"도서 '{book['title']}' (저자 {book['author']}): "
        + (f"지금 {book['availableCopies']}권 대여 가능" if book["availableCopies"] else "모두 대여 중이라 지금은 빌릴 수 없음")
        for book in spring_get("/api/books")
        if book["title"].replace(" ", "") in asked
        or any(len(name) > 1 and name in asked for name in book["author"].split())]


def answer(generate: Callable[[str, list[dict]], str], retriever: Retriever, question: str,
           history: list[dict], authorization: str | None) -> tuple[str, list[str]]:
    if asks_my_loans(retriever, question):
        return my_loans(authorization), []

    books = find_books(question)
    # 책을 묻는 질문에는 관련이 뚜렷한 안내문만 붙인다.
    passages = retriever.search(question, at_least=0.55 if books else 0.45)
    if not books and not passages:
        return NO_FACTS, []

    facts = "\n".join([*books, *(f"{p.source}: {p.text}" for p in passages)])
    prompt = PROMPT.format(facts=facts, question=question)
    text = generate(SYSTEM, [*history[-4:], {"role": "user", "content": prompt}])
    return text.replace("**", "").strip(), [p.source for p in passages]
