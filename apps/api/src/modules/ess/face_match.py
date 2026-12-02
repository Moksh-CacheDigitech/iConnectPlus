"""On-prem 1:1 face matching for ESS (OpenCV YuNet detect + SFace embeddings).

Fail-closed: if models are missing or OpenCV face modules unavailable, matching raises.
Cosine similarity on SFace features; default threshold 0.80
(override via ``settings.ess_face_match_threshold``).

Note: OpenCV's published SFace operating point is often ~0.36 cosine for "same person".
The product default is 0.65 (65% match for attendance). Tune ``ESS_FACE_MATCH_THRESHOLD``.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Sequence

import numpy as np

from core.config import settings
from core.logging import get_logger

logger = get_logger(__name__)

DEFAULT_THRESHOLD = 0.80
DET_NAME = "face_detection_yunet_2023mar.onnx"
REC_NAME = "face_recognition_sface_2021dec.onnx"

_MODEL_LOCK = threading.Lock()
_DETECTOR = None
_RECOGNIZER = None
_FACE_APP_ERROR: str | None = None


class FaceMatchUnavailableError(RuntimeError):
    """Raised when the face model cannot be loaded."""


class FaceNotDetectedError(ValueError):
    """Raised when no face is found in an image."""


@dataclass(frozen=True)
class FaceCompareResult:
    similarity: float
    enrolled_face_found: bool
    probe_face_found: bool
    matched: bool


def face_match_threshold() -> float:
    raw = getattr(settings, "ess_face_match_threshold", None)
    try:
        value = float(raw if raw is not None else DEFAULT_THRESHOLD)
    except (TypeError, ValueError):
        value = DEFAULT_THRESHOLD
    return min(0.99, max(0.1, value))


def model_root() -> Path:
    configured = (getattr(settings, "ess_face_model_root", None) or "").strip()
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parents[3] / "var" / "face-models"


def _load_engines():
    global _DETECTOR, _RECOGNIZER, _FACE_APP_ERROR
    if _DETECTOR is not None and _RECOGNIZER is not None:
        return _DETECTOR, _RECOGNIZER
    if _FACE_APP_ERROR:
        raise FaceMatchUnavailableError(_FACE_APP_ERROR)

    with _MODEL_LOCK:
        if _DETECTOR is not None and _RECOGNIZER is not None:
            return _DETECTOR, _RECOGNIZER
        if _FACE_APP_ERROR:
            raise FaceMatchUnavailableError(_FACE_APP_ERROR)

        try:
            import cv2
        except ImportError as exc:
            _FACE_APP_ERROR = (
                "OpenCV is not installed (pip install -r requirements-face.txt)"
            )
            raise FaceMatchUnavailableError(_FACE_APP_ERROR) from exc

        if not hasattr(cv2, "FaceDetectorYN") or not hasattr(cv2, "FaceRecognizerSF"):
            _FACE_APP_ERROR = (
                "OpenCV build lacks FaceDetectorYN/FaceRecognizerSF"
            )
            raise FaceMatchUnavailableError(_FACE_APP_ERROR)

        root = model_root()
        det_path = root / DET_NAME
        rec_path = root / REC_NAME
        if not det_path.is_file() or not rec_path.is_file():
            _FACE_APP_ERROR = (
                "Face recognition models missing. "
                "Run: python scripts/bootstrap_face_models.py"
            )
            raise FaceMatchUnavailableError(_FACE_APP_ERROR)

        try:
            # Score 0.5 suits phone selfies (0.7 often misses glasses / soft focus).
            detector = cv2.FaceDetectorYN.create(
                str(det_path), "", (320, 320), 0.5, 0.3, 5000
            )
            recognizer = cv2.FaceRecognizerSF.create(str(rec_path), "")
        except Exception as exc:  # noqa: BLE001
            _FACE_APP_ERROR = f"Failed to load face models ({exc})"
            logger.error("Face model load failed: %s", exc)
            raise FaceMatchUnavailableError(_FACE_APP_ERROR) from exc

        _DETECTOR = detector
        _RECOGNIZER = recognizer
        return _DETECTOR, _RECOGNIZER


def _decode_image_bgr(raw: bytes):
    """Decode JPEG/PNG to BGR, applying EXIF orientation (phone cameras)."""
    import cv2

    if not raw:
        raise FaceNotDetectedError("Empty image")

    # Pillow honors EXIF orientation that OpenCV imdecode ignores — critical for
    # Expo Go / Android selfies vs browser captures.
    try:
        from io import BytesIO

        from PIL import Image, ImageOps

        with Image.open(BytesIO(raw)) as pil:
            pil = ImageOps.exif_transpose(pil)
            if pil.mode not in ("RGB", "L"):
                pil = pil.convert("RGB")
            elif pil.mode == "L":
                pil = pil.convert("RGB")
            rgb = np.asarray(pil)
            if rgb.ndim != 3 or rgb.shape[2] != 3:
                raise FaceNotDetectedError("Could not decode image")
            return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    except FaceNotDetectedError:
        raise
    except Exception:  # noqa: BLE001 — fall back to OpenCV decode
        pass

    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise FaceNotDetectedError("Could not decode image")
    return img


def _resize_for_detect(img, *, max_side: int = 720):
    """Downscale large phone photos — YuNet is more reliable at moderate sizes."""
    import cv2

    h, w = img.shape[:2]
    side = max(h, w)
    if side <= max_side:
        return img, 1.0
    scale = max_side / float(side)
    new_w = max(1, int(round(w * scale)))
    new_h = max(1, int(round(h * scale)))
    return cv2.resize(img, (new_w, new_h), interpolation=cv2.INTER_AREA), scale


def _detect_faces_on(detector, img):
    h, w = img.shape[:2]
    if h < 48 or w < 48:
        return None
    detector.setInputSize((w, h))
    _retval, faces = detector.detect(img)
    if faces is None or len(faces) == 0:
        return None
    return faces


def _candidate_views(img):
    """Phone selfies often need rotation / mirror before YuNet sees a face."""
    import cv2

    yield "orig", img
    h, w = img.shape[:2]
    # Center crop (~preview circle area) — face is usually in the middle.
    side = int(min(h, w) * 0.72)
    if side >= 96:
        y0 = max(0, (h - side) // 2)
        x0 = max(0, (w - side) // 2)
        yield "center", img[y0 : y0 + side, x0 : x0 + side]
    yield "rot90", cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
    yield "rot270", cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE)
    yield "rot180", cv2.rotate(img, cv2.ROTATE_180)
    yield "flip", cv2.flip(img, 1)


def _largest_face_feature(raw: bytes) -> list[float]:
    import cv2

    detector, recognizer = _load_engines()
    original = _decode_image_bgr(raw)
    # Slightly lower threshold for soft phone JPEGs / glasses.
    try:
        detector.setScoreThreshold(0.45)
    except Exception:  # noqa: BLE001
        pass

    best_face = None
    best_img = None
    best_area = -1.0

    for _name, view in _candidate_views(original):
        scaled, _scale = _resize_for_detect(view)
        faces = _detect_faces_on(detector, scaled)
        if faces is None:
            continue
        for face in faces:
            area = float(face[2] * face[3])
            if area > best_area:
                best_area = area
                best_face = face
                best_img = scaled

    if best_face is None or best_img is None:
        h, w = original.shape[:2]
        logger.info(
            "Face detect miss image=%sx%s bytes=%s", w, h, len(raw)
        )
        raise FaceNotDetectedError(
            "No face detected. Use a clear, centered selfie with good lighting."
        )

    aligned = recognizer.alignCrop(best_img, best_face)
    feat = recognizer.feature(aligned)
    vec = np.asarray(feat, dtype=np.float64).reshape(-1)
    norm = np.linalg.norm(vec)
    if norm > 0:
        vec = vec / norm
    out = [float(x) for x in vec]
    if len(out) < 64:
        raise FaceMatchUnavailableError("Unexpected face embedding size")
    return out


def embed_face_bytes(raw: bytes) -> list[float]:
    """Return L2-normalized SFace embedding for the largest face in ``raw``."""
    return _largest_face_feature(raw)


def require_quality_face(raw: bytes, *, strict: bool = True) -> None:
    """Fail if the image does not pass the centered-face quality gate."""
    if not strict:
        # Still require any detectable face via embedding path later.
        return
    if not face_present(raw):
        raise FaceNotDetectedError(
            "Face quality too low. Center a clear, well-lit face in the circle and retry."
        )


def normalize_embedding_store(raw) -> list[list[float]]:
    """Accept legacy list[float] or multi-template dict/list payload."""
    if raw is None:
        return []
    if isinstance(raw, list):
        if raw and isinstance(raw[0], (int, float)):
            vec = [float(x) for x in raw]
            return [vec] if len(vec) >= 64 else []
        out: list[list[float]] = []
        for item in raw:
            if isinstance(item, list) and len(item) >= 64:
                out.append([float(x) for x in item])
            elif isinstance(item, dict):
                emb = item.get("embedding")
                if isinstance(emb, list) and len(emb) >= 64:
                    out.append([float(x) for x in emb])
        return out
    if isinstance(raw, dict):
        templates = raw.get("templates")
        if isinstance(templates, list):
            return normalize_embedding_store(templates)
        emb = raw.get("embedding")
        if isinstance(emb, list) and len(emb) >= 64:
            return [[float(x) for x in emb]]
    return []


def build_embedding_store(
    existing,
    new_embedding: Sequence[float],
    *,
    fingerprint: str | None = None,
    max_templates: int = 3,
) -> dict:
    """Append a template (newest first), capped at ``max_templates``."""
    from datetime import datetime, timezone

    templates = normalize_embedding_store(existing)
    templates.insert(0, [float(x) for x in new_embedding])
    max_n = max(1, int(max_templates or 1))
    templates = templates[:max_n]
    payload_templates = []
    for i, vec in enumerate(templates):
        entry: dict = {"embedding": vec, "created_at": datetime.now(timezone.utc).isoformat()}
        if i == 0 and fingerprint:
            entry["fingerprint"] = fingerprint
        payload_templates.append(entry)
    return {"version": 1, "templates": payload_templates}


def _face_quality_ok(face, *, img_w: int, img_h: int) -> bool:
    """Strict gate for live green ring — clear, large, centered face only.

    YuNet row: x, y, w, h, …landmarks…, score
    """
    try:
        x, y, fw, fh = (float(face[0]), float(face[1]), float(face[2]), float(face[3]))
        score = float(face[-1])
    except (TypeError, ValueError, IndexError):
        return False

    if img_w < 48 or img_h < 48 or fw <= 1 or fh <= 1:
        return False
    # High confidence — skin blobs / blur must not pass.
    if score < 0.62:
        return False

    area_frac = (fw * fh) / float(img_w * img_h)
    # Face should fill a meaningful part of the selfie frame.
    if area_frac < 0.10 or area_frac > 0.72:
        return False

    cx = x + fw / 2.0
    cy = y + fh / 2.0
    # Must sit near the guide circle (center of frame).
    if abs(cx - img_w / 2.0) > img_w * 0.22:
        return False
    if abs(cy - img_h / 2.0) > img_h * 0.22:
        return False

    aspect = fw / fh
    if aspect < 0.55 or aspect > 1.55:
        return False
    return True


def face_present(raw: bytes) -> bool:
    """True only for a clear, centered face suitable for enrollment selfie.

    Optimized for live UX probes: decode once, small input, early exit.
    """
    import cv2

    detector, _recognizer = _load_engines()
    original = _decode_image_bgr(raw)
    try:
        detector.setScoreThreshold(0.55)
    except Exception:  # noqa: BLE001
        pass

    # Prefer upright frame first (common path); flip only if needed.
    for view in (original, cv2.flip(original, 1)):
        scaled, _scale = _resize_for_detect(view, max_side=480)
        sh, sw = scaled.shape[:2]
        faces = _detect_faces_on(detector, scaled)
        if faces is None:
            continue
        for face in faces:
            if _face_quality_ok(face, img_w=sw, img_h=sh):
                return True
    return False


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    va = np.asarray(a, dtype=np.float64).reshape(-1)
    vb = np.asarray(b, dtype=np.float64).reshape(-1)
    if va.size == 0 or vb.size == 0 or va.size != vb.size:
        return 0.0
    na = np.linalg.norm(va)
    nb = np.linalg.norm(vb)
    if na <= 0 or nb <= 0:
        return 0.0
    return float(np.dot(va / na, vb / nb))


def compare_embeddings(
    enrolled: Sequence[float],
    probe: Sequence[float],
    *,
    threshold: float | None = None,
) -> FaceCompareResult:
    sim = cosine_similarity(enrolled, probe)
    thr = face_match_threshold() if threshold is None else threshold
    return FaceCompareResult(
        similarity=sim,
        enrolled_face_found=True,
        probe_face_found=True,
        matched=sim >= thr,
    )


def compare_faces(
    enrolled_bytes: bytes,
    probe_bytes: bytes,
    *,
    enrolled_embedding: Sequence[float] | list | dict | None = None,
    threshold: float | None = None,
) -> FaceCompareResult:
    """1:1 compare against one or many enrolled templates (best score wins)."""
    thr = face_match_threshold() if threshold is None else threshold
    enrolled_vecs = normalize_embedding_store(enrolled_embedding)
    if not enrolled_vecs:
        try:
            enrolled_vecs = [embed_face_bytes(enrolled_bytes)]
        except FaceNotDetectedError:
            return FaceCompareResult(
                similarity=0.0,
                enrolled_face_found=False,
                probe_face_found=True,
                matched=False,
            )

    try:
        probe_vec = embed_face_bytes(probe_bytes)
    except FaceNotDetectedError:
        return FaceCompareResult(
            similarity=0.0,
            enrolled_face_found=True,
            probe_face_found=False,
            matched=False,
        )

    best = compare_embeddings(enrolled_vecs[0], probe_vec, threshold=thr)
    for vec in enrolled_vecs[1:]:
        cand = compare_embeddings(vec, probe_vec, threshold=thr)
        if cand.similarity > best.similarity:
            best = cand
    return best


@lru_cache(maxsize=1)
def matcher_health() -> dict[str, str | bool]:
    try:
        _load_engines()
        return {"ok": True, "engine": "opencv-yunet-sface"}
    except FaceMatchUnavailableError as exc:
        return {"ok": False, "error": str(exc)}
