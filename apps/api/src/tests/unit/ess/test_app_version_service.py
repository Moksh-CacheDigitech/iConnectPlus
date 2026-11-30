"""Unit tests for ESS force-update version policy helpers."""

from modules.ess.app_version_service import (
    EssAppVersionService,
    build_less_than,
    parse_semver,
    version_less_than,
)


def test_parse_semver_pads_and_strips_metadata():
    assert parse_semver("1") == (1, 0, 0)
    assert parse_semver("1.2") == (1, 2, 0)
    assert parse_semver("1.2.3-beta+build") == (1, 2, 3)
    assert parse_semver("") is None
    assert parse_semver("abc") is None


def test_version_less_than():
    assert version_less_than("1.0.0", "1.0.1") is True
    assert version_less_than("1.0.1", "1.0.1") is False
    assert version_less_than("1.1.0", "1.0.9") is False
    assert version_less_than("", "1.0.0") is False
    assert version_less_than("1.0.0", "") is False


def test_build_less_than_numeric_and_lexicographic():
    assert build_less_than("7", "10") is True
    assert build_less_than("10", "10") is False
    assert build_less_than("20260330.a", "20260330.b") is True
    assert build_less_than("", "10") is False


def test_get_policy_reads_settings(monkeypatch):
    monkeypatch.setenv("ESS_MIN_APP_VERSION", "1.0.2")
    monkeypatch.setenv("ESS_LATEST_APP_VERSION", "1.0.3")
    monkeypatch.setenv("ESS_FORCE_WEB_UPDATE", "true")
    from core.config import get_settings

    get_settings.cache_clear()
    policy = EssAppVersionService().get_policy()
    get_settings.cache_clear()

    assert policy.min_version == "1.0.2"
    assert policy.latest_version == "1.0.3"
    assert policy.force_web_update is True
    assert "6838875125" in policy.ios_store_url
    assert "com.iconnectplusin.employeeportal" in policy.android_store_url
