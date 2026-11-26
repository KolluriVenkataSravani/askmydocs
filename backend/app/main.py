from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routes.documents import router as documents_router
from app.routes.knowledge_spaces import router as knowledge_spaces_router
from app.routes.chats import router as chats_router

settings = get_settings()
app = FastAPI(title=settings.app_name, version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(knowledge_spaces_router)
app.include_router(documents_router)
app.include_router(chats_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "askmydocs-backend"}
