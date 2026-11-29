"""Local retrieval over curated notes, with Ollama embeddings for private documents."""
import re

import requests

from .config import EMBED_MODEL, OLLAMA_URL, ROOT

KNOWLEDGE_DIR = ROOT / 'knowledge'
CHUNK_SIZE = 700
CHUNK_OVERLAP = 100


def embed(texts: list[str]) -> list[list[float]]:
    response = requests.post(
        f'{OLLAMA_URL}/api/embed',
        json={'model': EMBED_MODEL, 'input': texts}, timeout=120,
    )
    response.raise_for_status()
    return response.json()['embeddings']


def _chunks(text: str):
    text = ' '.join(text.split())
    for start in range(0, len(text), CHUNK_SIZE - CHUNK_OVERLAP):
        chunk = text[start:start + CHUNK_SIZE]
        if len(chunk) >= 50:
            yield chunk
        if start + CHUNK_SIZE >= len(text):
            break


def _terms(text: str) -> set[str]:
    return set(re.findall(r"[\w+#.-]{2,}", text.casefold()))


def search(query: str, limit: int = 3) -> str:
    """Find relevant passages in curated local notes without native extensions."""
    if not KNOWLEDGE_DIR.is_dir():
        return ''
    query_terms = _terms(query)
    if not query_terms:
        return ''

    passages = []
    for path in sorted(KNOWLEDGE_DIR.iterdir()):
        if path.suffix.lower() != '.txt':
            continue
        try:
            content = path.read_text(encoding='utf-8')
        except (OSError, UnicodeError):
            continue
        for chunk in _chunks(content):
            terms = _terms(chunk)
            overlap = len(query_terms & terms)
            if overlap:
                passages.append((overlap / len(query_terms), path.name, chunk))

    passages.sort(key=lambda item: item[0], reverse=True)
    return '\n\n'.join(
        f'Source: {source}\n{content}'
        for _, source, content in passages[:max(0, limit)]
    )
