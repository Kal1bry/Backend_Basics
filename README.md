# LLM Chat — ChatGPT-like Application

A full-stack chat application with a local LLM, JWT authentication, GitHub OAuth, and persistent chat history.

## Stack
- **Backend**: Python, FastAPI, PostgreSQL, Redis, SQLAlchemy, Alembic
- **Frontend**: React (Vite + TypeScript)
- **Auth**: JWT (access + refresh tokens), GitHub OAuth
- **LLM**: llama-cpp-python (local GGUF model, CPU inference)
- **Architecture**: MCS (Model–Controller–Service) for the SPA + REST API setup

## Project Structure
```
llm-chat/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # Route handlers (controllers)
│   │   ├── core/               # Config, security, dependencies
│   │   ├── db/                 # Database session
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic schemas
│   │   ├── services/           # Business logic
│   │   └── repositories/       # DB query layer
│   ├── alembic/                # DB migrations
│   └── main.py
├── frontend/
│   └── src/
│       ├── api/                # Axios client + endpoints
│       ├── components/         # React components
│       ├── hooks/              # Custom hooks
│       ├── pages/              # Page-level components
│       ├── stores/             # Zustand state
│       └── types/              # TypeScript types
└── docker-compose.yml
```

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- A GGUF model file (e.g. `tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf`)

### 1. Clone & setup environment
```bash
git clone <your-repo>
cd llm-chat

# Backend
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Copy env and fill in values
cp .env.example .env
```

### 2. Configure `.env`
```env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/llmchat
REDIS_URL=redis://localhost:6379
SECRET_KEY=your-super-secret-key-change-this
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=30

GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GITHUB_REDIRECT_URI=http://localhost:8000/api/v1/auth/github/callback

LLM_MODEL_PATH=./model.gguf
LLM_N_CTX=2048
LLM_N_THREADS=4
```

### 3. Run migrations
```bash
cd backend
alembic upgrade head
```

### 4. Place model file
Download a GGUF model (e.g. TinyLlama) and place it at `backend/model.gguf`.

### 5. Start backend
```bash
cd backend
uvicorn main:app --reload --port 8000
```

### 6. Start frontend
```bash
cd frontend
npm install
npm run dev
```

App runs at http://localhost:5173, API at http://localhost:8000.

## GitHub OAuth Setup
1. Go to GitHub Settings → Developer settings → OAuth Apps → New OAuth App
2. Homepage URL: `http://localhost:5173`
3. Authorization callback URL: `http://localhost:8000/api/v1/auth/github/callback`
4. Copy Client ID and Client Secret into `.env`

## Architecture Notes

### MCS (Model–Controller–Service)
- **Models** (`app/models/`): SQLAlchemy ORM tables — User, Chat, Message, RefreshSession
- **Controllers** (`app/api/v1/endpoints/`): Thin FastAPI route handlers — validate input, call service, return response
- **Services** (`app/services/`): All business logic — auth flows, chat management, LLM calls

### JWT + Refresh Tokens + Redis
1. On login, a short-lived access token (30 min) and a long-lived refresh token (30 days) are issued
2. The refresh token is stored in Redis with a TTL of 30 days (key: `refresh:{token}`)
3. When the access token expires, the client calls `POST /auth/refresh` with the refresh token
4. On logout, the refresh token is deleted from Redis immediately

### Streaming LLM
The `/chats/{id}/stream` endpoint uses Server-Sent Events (SSE) to stream tokens from llama-cpp-python to the browser in real time.
