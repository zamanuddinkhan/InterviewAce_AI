"""Check the curated knowledge notes used directly during local retrieval."""
from .app.rag import KNOWLEDGE_DIR


def main():
    notes = sorted(KNOWLEDGE_DIR.glob('*.txt'))
    if not notes:
        print(f'No .txt notes found in {KNOWLEDGE_DIR}.')
        return
    print(f'{len(notes)} knowledge note(s) are ready; no index build is required.')
    for path in notes:
        print(f'  {path.name}')

if __name__ == '__main__':
    main()
