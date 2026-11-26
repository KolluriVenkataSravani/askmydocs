from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AskMyDocs"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://askmydocs:askmydocs@localhost:5432/askmydocs"
    deepseek_api_key: str = ""
    deepseek_api_base: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"
    tavily_api_key: str = ""
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-mpnet-base-v2"
    chroma_persist_dir: str = "./data/chroma"
    pdf_storage_dir: str = "./data/pdfs"
    max_pdf_size_mb: int = 25
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        if self.environment == "development":
            origins.extend(("http://localhost:5173", "http://127.0.0.1:5173"))
        return list(dict.fromkeys(origins))


@lru_cache
def get_settings() -> Settings:
    return Settings()
