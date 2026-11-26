import json

import httpx
import pytest

from app.services.web_search import TavilySearchService, WebSearchError


async def test_tavily_search_sends_query_and_returns_safe_unique_results():
    def handler(request):
        payload = json.loads(request.content)
        assert request.url == "https://api.tavily.com/search"
        assert payload["api_key"] == "test-key"
        assert payload["query"] == "public question"
        assert payload["include_raw_content"] is False
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "title": "Reference",
                        "url": "https://example.com/page",
                        "content": "Useful excerpt",
                    },
                    {
                        "title": "Duplicate",
                        "url": "https://example.com/page",
                        "content": "Duplicate excerpt",
                    },
                    {
                        "title": "Unsafe link",
                        "url": "javascript:alert(1)",
                        "content": "Ignore",
                    },
                ],
            },
            request=request,
        )

    service = TavilySearchService(
        api_key="test-key",
        transport=httpx.MockTransport(handler),
    )

    results = await service.search(" public question ")

    assert len(results) == 1
    assert results[0].title == "Reference"
    assert results[0].url == "https://example.com/page"
    assert results[0].content == "Useful excerpt"


async def test_tavily_search_reports_missing_api_key():
    with pytest.raises(WebSearchError, match="TAVILY_API_KEY"):
        await TavilySearchService(api_key="").search("question")
