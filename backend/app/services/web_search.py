from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

from app.config import get_settings


class WebSearchError(RuntimeError):
    pass


@dataclass(frozen=True)
class WebSearchResult:
    title: str
    url: str
    content: str


class TavilySearchService:
    endpoint = "https://api.tavily.com/search"

    def __init__(
        self,
        api_key: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.api_key = get_settings().tavily_api_key if api_key is None else api_key
        self.transport = transport

    async def search(self, query: str) -> list[WebSearchResult]:
        if not self.api_key:
            raise WebSearchError(
                "Web search is not configured. Set TAVILY_API_KEY in the backend environment."
            )

        normalized_query = query.strip()[:500]
        if not normalized_query:
            raise WebSearchError("The web search query cannot be empty.")

        try:
            async with httpx.AsyncClient(timeout=10.0, transport=self.transport) as client:
                response = await client.post(
                    self.endpoint,
                    json={
                        "api_key": self.api_key,
                        "query": normalized_query,
                        "search_depth": "basic",
                        "max_results": 5,
                        "include_answer": False,
                        "include_raw_content": False,
                    },
                )
                response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in {401, 403}:
                raise WebSearchError(
                    "Tavily rejected the API key. Check TAVILY_API_KEY."
                ) from exc
            raise WebSearchError(
                f"Tavily web search failed with HTTP {exc.response.status_code}."
            ) from exc
        except httpx.TimeoutException as exc:
            raise WebSearchError("Tavily web search timed out.") from exc
        except httpx.RequestError as exc:
            raise WebSearchError("Tavily web search is temporarily unavailable.") from exc

        try:
            payload = response.json()
        except ValueError as exc:
            raise WebSearchError("Tavily returned an invalid response.") from exc

        if not isinstance(payload, dict) or not isinstance(payload.get("results"), list):
            raise WebSearchError("Tavily returned an invalid search result list.")

        results: list[WebSearchResult] = []
        seen_urls: set[str] = set()
        for item in payload["results"]:
            if not isinstance(item, dict):
                continue
            title = item.get("title")
            url = item.get("url")
            content = item.get("content", "")
            if not isinstance(title, str) or not isinstance(url, str):
                continue

            parsed_url = urlparse(url)
            if parsed_url.scheme not in {"http", "https"} or not parsed_url.netloc or url in seen_urls:
                continue

            seen_urls.add(url)
            results.append(WebSearchResult(
                title=title[:300],
                url=url,
                content=content[:1200] if isinstance(content, str) else "",
            ))
            if len(results) == 5:
                break

        return results
