from app.config import Settings


def test_development_cors_allows_both_loopback_hosts():
    settings = Settings(environment="development", cors_origins="http://example.test")

    assert settings.cors_origin_list == [
        "http://example.test",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]


def test_non_development_cors_uses_configured_origins():
    settings = Settings(environment="production", cors_origins="https://example.test")

    assert settings.cors_origin_list == ["https://example.test"]
