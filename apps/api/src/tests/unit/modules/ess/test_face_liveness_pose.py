"""Pose / instruction helpers for face capture liveness (no OpenCV models)."""

from modules.ess.face_liveness import FaceGeometry, parse_instruction, pose_matches


def _geo(*, yaw: float, pitch: float = 0.0) -> FaceGeometry:
    return FaceGeometry(
        cx=100,
        cy=100,
        w=80,
        h=100,
        yaw=yaw,
        pitch=pitch,
        score=0.9,
        img_w=320,
        img_h=320,
    )


def test_parse_instruction_valid():
    assert parse_instruction("look_left") == "look_left"
    assert parse_instruction("LOOK_UP") == "look_up"


def test_pose_look_left_right_straight():
    assert pose_matches("look_left", _geo(yaw=-0.2)) is True
    assert pose_matches("look_left", _geo(yaw=0.2)) is False
    assert pose_matches("look_right", _geo(yaw=0.2)) is True
    assert pose_matches("look_straight", _geo(yaw=0.02)) is True
    assert pose_matches("look_straight", _geo(yaw=0.25)) is False


def test_pose_look_up():
    assert pose_matches("look_up", _geo(yaw=0.0, pitch=0.15)) is True
    assert pose_matches("look_up", _geo(yaw=0.0, pitch=0.01)) is False
