"""답변 문장을 만드는 언어 모델. 화면에서 Ollama와 Claude 중 하나를 고른다."""

import os

import anthropic
import httpx
import ollama

OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "exaone3.5:2.4b")
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")

ollama_client = ollama.Client(timeout=110)
claude_client = anthropic.Anthropic(timeout=50, max_retries=1)


class ModelUnavailable(Exception):
    """이용자에게 보여줄 문장을 담는다."""


def ask_ollama(system: str, messages: list[dict]) -> str:
    try:
        response = ollama_client.chat(
            model=OLLAMA_MODEL,
            messages=[{"role": "system", "content": system}, *messages],
            options={"temperature": 0, "num_ctx": 4096, "num_predict": 400},
            keep_alive="30m",  # 모델을 메모리에 두어 다음 답변을 빠르게 한다
        )
    except (ollama.ResponseError, ConnectionError, httpx.HTTPError) as e:
        raise ModelUnavailable("Ollama가 답변하지 못했습니다. Ollama가 켜져 있는지 확인해 주세요.") from e
    return response.message.content


def ask_claude(system: str, messages: list[dict]) -> str:
    if not (claude_client.api_key or claude_client.auth_token or claude_client.credentials):
        raise ModelUnavailable("Claude API 키가 설정되지 않았습니다. Ollama를 선택해 주세요.")
    try:
        response = claude_client.beta.messages.create(
            model=CLAUDE_MODEL,
            max_tokens=16000,
            system=system,
            messages=messages,
            output_config={"effort": "low"},  # 짧은 안내이므로 응답 속도를 우선한다
            # 안전 분류기가 잘못 거절하면 다른 Claude 모델이 이어서 답한다
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError as e:
        raise ModelUnavailable("Claude API 키가 올바르지 않습니다. Ollama를 선택해 주세요.") from e
    except anthropic.RateLimitError as e:
        raise ModelUnavailable("Claude 사용량 한도를 넘었습니다. 잠시 후 다시 시도해 주세요.") from e
    except anthropic.APIStatusError as e:  # 크레딧 부족 등
        raise ModelUnavailable("Claude API 오류로 답변하지 못했습니다. Ollama를 선택해 주세요.") from e
    except anthropic.APIConnectionError as e:
        raise ModelUnavailable("Claude에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.") from e
    if response.stop_reason == "refusal":
        return "이 질문에는 답변을 드리기 어렵습니다."
    return "".join(block.text for block in response.content if block.type == "text")


MODELS = {"ollama": ask_ollama, "claude": ask_claude}
