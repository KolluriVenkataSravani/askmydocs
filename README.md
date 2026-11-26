# AskMyDocs

AskMyDocs is a multilingual, multi-document Retrieval-Augmented Generation application.

## Architecture

```text
React + TypeScript
        |
     REST API
        |
FastAPI -> PostgreSQL (users, spaces, documents, chats, messages)
        |
        +-> ChromaDB (embeddings and retrieval metadata)
        |
        +-> Local SentenceTransformer (embedding generation)
        |
        +-> DeepSeek (OpenAI-compatible chat API)
```

PostgreSQL is the source of truth for application records and conversation history. ChromaDB stores vector chunks and metadata. Original PDFs remain in persistent storage.

## Retrieval Scopes

| Scope | Required filter |
|---|---|
| Document | `user_id + document_id` |
| Knowledge space | `user_id + knowledge_space_id` |
| Global | `user_id` |

The backend validates scope ownership before chat creation. Sending a message uses the scope persisted on the chat; frontend message payloads cannot override it.

## RAG Pipeline

1. Validate PDF filename, size, and content signature.
2. Hash the PDF with SHA-256.
3. Save the original PDF.
4. Extract Unicode text and page numbers with PyMuPDF.
5. Mark PDFs with no extractable text as `scanned`; OCR is not silently inferred.
6. Split text into overlapping chunks.
7. Embed chunks locally with `paraphrase-multilingual-mpnet-base-v2`.
8. Store vectors and metadata in ChromaDB.
9. Embed the query and retrieve only chunks matching the secure metadata filter.
10. Build a grounded prompt that marks retrieved documents as untrusted.
11. Call DeepSeek and persist the answer and citations.

## Multilingual Support

PyMuPDF preserves Unicode text. The configured multilingual embedding model supports cross-language semantic retrieval. Answers default to the user's question language. Real OCR is required for scanned PDFs; this version explicitly reports `scanned` instead of pretending text was indexed.

Representative tests cover English, Hindi, Urdu, and Telugu text. Retrieval quality should be evaluated with real questions and documents before changing the embedding model.

## Development Authentication

The initial boundary uses `X-Dev-User`:

```text
X-Dev-User: dev-user@example.com
```

The backend creates or selects a matching development user. Before public deployment, replace this mechanism with a real identity provider or server-side session system, authorization middleware, HTTPS, and server-side access control tests.

## Environment

Copy `.env.example` to `.env` and set:

- `DEEPSEEK_API_KEY`
- `DEEPSEEK_API_BASE`
- `DEEPSEEK_MODEL`
- `TAVILY_API_KEY` (Tavily API key for web search when document context is insufficient)
- `EMBEDDING_MODEL`
- `DATABASE_URL`
- `CHROMA_PERSIST_DIR`
- `PDF_STORAGE_DIR`
- `MAX_PDF_SIZE_MB`

Never commit `.env` or API keys.

Web search is available through Tavily. Create an API key in the [Tavily dashboard](https://app.tavily.com/), set `TAVILY_API_KEY` in `.env`, and restart the backend. When the model chooses to search, the app sends its concise search query to Tavily; retrieved document passages are not sent to the search provider. The chat indicates that web search may be used, and web citations link to their original pages.

## Run Locally

Backend:

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[test]'
uvicorn app.main:app --reload
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

PostgreSQL and migrations must be available. Alembic migration:

```bash
cd backend
source .venv/bin/activate
alembic upgrade head
```

## Docker

```bash
docker compose up --build
```

The backend container creates and uses its own Python 3.11 virtual environment at `/opt/venv`; no host Python installation or host `.venv` is needed for Docker. The first build downloads PyTorch, ChromaDB, PDF, and embedding dependencies. Subsequent builds reuse Docker's pip cache while `pyproject.toml` is unchanged. For local backend development outside Docker, use the separate Python 3.11 `.venv` instructions above.

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- Health: `http://localhost:8000/health`

Persistent volumes preserve PostgreSQL, uploaded PDFs, and ChromaDB across restarts.

## Low-Cost Private VPS Deployment

The production Compose profile is intended for a private, single-user demo. Caddy provides HTTPS and password-protects the frontend and API. The existing `X-Dev-User` identity is not suitable for a public multi-user launch; use real authentication before opening the app to the public.

The app runs its multilingual embedding model locally, so choose an x86_64 Linux VPS with at least 4 GB RAM; 8 GB RAM and 40 GB disk are safer for document ingestion and model downloads. Hosting and domain registration are separate costs, and DeepSeek/Tavily API usage is billed separately. Compare domain renewal prices, not just first-year promotions.

1. Buy a domain and create an Ubuntu VPS. Add a DNS `A` record for the domain pointing to the VPS public IPv4 address; optionally point `www` to the same IP with an `A` record or `CNAME`. If you use IPv6, add an `AAAA` record only when it points to the VPS. Allow inbound ports 80 and 443, and SSH (port 22) only from your IP where possible. Do not expose PostgreSQL port 5432.
2. Install Docker Engine and the Docker Compose plugin on the VPS using [Docker's official Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/).
3. Copy the project to the VPS (for example, clone a private Git repository or use `rsync`). Create `.env` from `.env.example`.
4. Configure `.env` for production:
   - Set `ENVIRONMENT=production` and `CORS_ORIGINS=https://your-domain,https://www.your-domain`.
   - Set `DOMAIN`, `BASIC_AUTH_USER`, and `BASIC_AUTH_HASH`.
   - Replace `POSTGRES_PASSWORD` with a fresh URL-safe password, for example generated with `openssl rand -hex 32`. The Compose file uses it to form `DATABASE_URL`.
   - Set valid `DEEPSEEK_API_KEY` and, if using web search, `TAVILY_API_KEY`.
   - Generate a Caddy Basic Auth password hash. On the VPS, enter the password without echoing it, then hash it:

     ```bash
     read -s -p "Demo password: " DEMO_PASSWORD; echo
     docker run --rm caddy:2-alpine caddy hash-password --plaintext "$DEMO_PASSWORD"
     unset DEMO_PASSWORD
     ```

     Store the resulting hash in `BASIC_AUTH_HASH` (quote it in `.env` because bcrypt hashes contain `$`). Keep the original password private; it is the password for opening the demo.
5. Restrict `.env` permissions with `chmod 600 .env`, then start the app:

   ```bash
   docker compose --profile production up -d --build
   ```

6. Once DNS resolves to the VPS and ports 80/443 are reachable, Caddy obtains and renews the HTTPS certificate automatically. Visit `https://your-domain`; the browser will prompt for the Basic Auth username and password.
7. Keep the Compose volumes backed up. They contain PostgreSQL records, uploaded PDFs, ChromaDB vectors, and Caddy's certificate data. Test restoring backups before relying on them.

The frontend and backend host ports are bound to `127.0.0.1`, so they are not exposed publicly; Caddy is the only public web entry point. For public multi-user access, replace the development identity mechanism with a real authentication provider before deployment.

## Tests

Backend:

```bash
cd backend
source .venv/bin/activate
python3 -m pytest -q
```

Frontend:

```bash
cd frontend
npm run build
```

RAG tests mock DeepSeek and do not consume API credits.

## Known Limitations

- Scanned PDFs are detected but not OCR-indexed in this initial version.
- Development authentication is not production authentication.
- Embedding model quality requires real multilingual evaluation.
- Global retrieval returns a balanced set only at the vector collection level; production ranking may need document quotaing or reranking.
- Document chunking does not yet perform layout-aware table or heading reconstruction.
