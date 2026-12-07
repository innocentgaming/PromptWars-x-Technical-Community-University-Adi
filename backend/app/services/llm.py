import logging

import httpx

from app.config import get_settings

logger = logging.getLogger("medistock.llm")


def synthesize_grounded_answer(
    *,
    question: str,
    deterministic_answer: str,
    supporting_facts: list[str],
    recommended_actions: list[str],
) -> tuple[str, bool]:
    """
    Use Gemini Flash to synthesize a concise, natural-language executive explanation
    strictly grounded in deterministic backend facts. Never overrides safety rules or
    mutates inventory; falls back cleanly to deterministic_answer if unavailable.
    """
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        return deterministic_answer, False

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
    facts_block = "\n".join(f"- {f}" for f in supporting_facts) or "- None"
    actions_block = "\n".join(f"- {a}" for a in recommended_actions) or "- None"

    prompt = (
        "You are MediStock AI's healthcare supply-chain assistant. "
        "Answer the administrator's question concisely (2-4 sentences) using ONLY the verified facts below. "
        "Do NOT invent numbers, stock levels, or override safety constraints.\n\n"
        f"Question: {question}\n"
        f"Baseline Summary: {deterministic_answer}\n"
        f"Verified Facts:\n{facts_block}\n"
        f"Recommended Actions:\n{actions_block}"
    )

    try:
        resp = httpx.post(
            url,
            headers={
                "Content-Type": "application/json",
                "X-goog-api-key": settings.GEMINI_API_KEY,
            },
            json={"contents": [{"parts": [{"text": prompt}]}]},
            timeout=8.0,
        )
        resp.raise_for_status()
        data = resp.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
            .strip()
        )
        if text:
            return text, True
    except Exception as exc:
        logger.warning("Gemini API unavailable, using deterministic fallback: %s", type(exc).__name__)

    return deterministic_answer, False
