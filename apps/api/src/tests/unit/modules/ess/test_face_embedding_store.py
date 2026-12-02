"""Multi-template face embedding store helpers."""

from modules.ess.face_match import build_embedding_store, normalize_embedding_store


def test_legacy_vector_normalizes():
    vec = [0.1] * 128
    assert len(normalize_embedding_store(vec)) == 1


def test_build_store_caps_templates():
    store = None
    for i in range(5):
        store = build_embedding_store(
            store,
            [float(i)] * 128,
            fingerprint=f"fp{i}",
            max_templates=3,
        )
    templates = normalize_embedding_store(store)
    assert len(templates) == 3
    assert templates[0][0] == 4.0  # newest first
