import os
from typing import AsyncGenerator

from app.core.config import settings

_llm = None


def get_llm():
    """Lazy-load the model once. Returns None if model file not found."""
    global _llm
    if _llm is not None:
        return _llm
    if not os.path.exists(settings.llm_model_path):
        return None
    try:
        from llama_cpp import Llama
        _llm = Llama(
            model_path=settings.llm_model_path,
            n_ctx=settings.llm_n_ctx,
            n_threads=settings.llm_n_threads,
            verbose=False,
        )
    except Exception as e:
        print(f"[LLM] Failed to load model: {e}")
        return None
    return _llm


def _build_prompt(user_message: str) -> str:
    """Simple instruction prompt compatible with most GGUF instruct models."""
    return (
        f"<|system|>You are a helpful assistant.</s>\n"
        f"<|user|>{user_message}</s>\n"
        f"<|assistant|>"
    )


async def generate_response(user_message: str) -> str:
    """Non-streaming: return full response text."""
    llm = get_llm()
    if llm is None:
        return "[Model not loaded. Place a GGUF file at the path configured in LLM_MODEL_PATH.]"
    prompt = _build_prompt(user_message)
    result = llm(prompt, max_tokens=settings.llm_max_tokens, stop=["</s>", "<|user|>"], stream=False)
    return result["choices"][0]["text"].strip()


async def stream_response(user_message: str) -> AsyncGenerator[str, None]:
    """Streaming: yield text chunks one by one."""
    llm = get_llm()
    if llm is None:
        yield "[Model not loaded. Place a GGUF file at the path configured in LLM_MODEL_PATH.]"
        return
    prompt = _build_prompt(user_message)
    for chunk in llm(prompt, max_tokens=settings.llm_max_tokens, stop=["</s>", "<|user|>"], stream=True):
        token = chunk["choices"][0]["text"]
        if token:
            yield token
