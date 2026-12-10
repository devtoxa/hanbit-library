import logging
import os
from pathlib import Path
from typing import Annotated, Literal

import httpx
import ollama
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

import assistant
import llm
from retriever import Retriever

EMBED_MODEL = os.getenv("EMBED_MODEL", "bge-m3")

log = logging.getLogger("uvicorn.error")
app = FastAPI(title="한빛 도서관 챗봇")
retriever = Retriever(llm.ollama_client, EMBED_MODEL, Path(__file__).parent / "docs")


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    question: str
    model: Literal["ollama", "claude"] = "ollama"
    history: list[Message] = []


class ChatResponse(BaseModel):
    answer: str
    sources: list[str]


@app.post("/chat")
def chat(request: ChatRequest, authorization: Annotated[str | None, Header()] = None) -> ChatResponse:
    """503 응답의 detail은 화면에 그대로 표시된다."""
    history = [m.model_dump() for m in request.history]
    try:
        text, sources = assistant.answer(
            llm.MODELS[request.model], retriever, request.question, history, authorization)
    except llm.ModelUnavailable as e:
        log.warning("%s (%r)", e, e.__cause__)
        raise HTTPException(503, str(e))
    except (ollama.ResponseError, ConnectionError, httpx.HTTPError) as e:
        log.error("안내문 검색(Ollama) 또는 도서 조회(Spring) 실패: %r", e)
        raise HTTPException(503, "자료를 찾지 못했습니다. Ollama가 켜져 있는지 확인해 주세요.")
    return ChatResponse(answer=text, sources=sources)
