import httpx
import redis.asyncio as aioredis
from fastapi import HTTPException, status
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.repositories.user_repo import UserRepository
from app.schemas.schemas import TokenResponse

_REFRESH_PREFIX = "refresh:"


class AuthService:
    def __init__(self, db: AsyncSession, redis: aioredis.Redis):
        self.db = db
        self.redis = redis
        self.user_repo = UserRepository(db)

    async def register(self, login: str, password: str):
        existing = await self.user_repo.get_by_login(login)
        if existing:
            raise HTTPException(status_code=400, detail="Login already taken")
        user = await self.user_repo.create(
            login=login,
            hashed_password=hash_password(password),
        )
        return user

    async def login(self, login: str, password: str) -> TokenResponse:
        user = await self.user_repo.get_by_login(login)
        if not user or not user.hashed_password:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        if not verify_password(password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        return await self._issue_tokens(user.id)

    async def refresh(self, refresh_token: str) -> TokenResponse:
        try:
            payload = decode_token(refresh_token)
            if payload.get("type") != "refresh":
                raise HTTPException(status_code=401, detail="Invalid token type")
            user_id = int(payload["sub"])
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid refresh token")

        stored = await self.redis.get(f"{_REFRESH_PREFIX}{refresh_token}")
        if not stored:
            raise HTTPException(status_code=401, detail="Session expired or revoked")

        # Rotate: delete old, issue new
        await self.redis.delete(f"{_REFRESH_PREFIX}{refresh_token}")
        return await self._issue_tokens(user_id)

    async def logout(self, refresh_token: str) -> None:
        await self.redis.delete(f"{_REFRESH_PREFIX}{refresh_token}")

    async def github_authorization_url(self) -> str:
        return (
            "https://github.com/login/oauth/authorize"
            f"?client_id={settings.github_client_id}"
            f"&redirect_uri={settings.github_redirect_uri}"
            f"&scope=read:user user:email"
        )

    async def github_callback_redirect_url(self, code: str) -> str:
        tokens = await self.github_login(code)
        return (
            f"{settings.frontend_url}/oauth/callback"
            f"?access_token={tokens.access_token}"
            f"&refresh_token={tokens.refresh_token}"
        )

    async def github_login(self, code: str) -> TokenResponse:
        """Exchange GitHub code for user, create/fetch user, issue tokens."""
        # Exchange code for access token
        async with httpx.AsyncClient() as client:
            token_resp = await client.post(
                "https://github.com/login/oauth/access_token",
                json={
                    "client_id": settings.github_client_id,
                    "client_secret": settings.github_client_secret,
                    "code": code,
                },
                headers={"Accept": "application/json"},
            )
        token_data = token_resp.json()
        gh_access_token = token_data.get("access_token")
        if not gh_access_token:
            raise HTTPException(status_code=400, detail="GitHub OAuth failed")

        # Fetch GitHub user info
        async with httpx.AsyncClient() as client:
            user_resp = await client.get(
                "https://api.github.com/user",
                headers={"Authorization": f"Bearer {gh_access_token}"},
            )
        gh_user = user_resp.json()
        github_id = str(gh_user["id"])
        github_login = gh_user.get("login", f"gh_{github_id}")

        user = await self.user_repo.get_by_github_id(github_id)
        if not user:
            # Try to find by login; append suffix if collision
            login = github_login
            if await self.user_repo.get_by_login(login):
                login = f"{login}_gh"
            user = await self.user_repo.create(
                login=login,
                github_id=github_id,
                github_username=github_login,
                email=gh_user.get("email"),
            )
        return await self._issue_tokens(user.id)

    async def _issue_tokens(self, user_id: int) -> TokenResponse:
        access = create_access_token(user_id)
        refresh = create_refresh_token(user_id)
        ttl = settings.refresh_token_expire_days * 86400
        await self.redis.setex(f"{_REFRESH_PREFIX}{refresh}", ttl, str(user_id))
        return TokenResponse(access_token=access, refresh_token=refresh)
