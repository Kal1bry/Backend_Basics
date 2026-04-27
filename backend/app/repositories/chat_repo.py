from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import Chat, Message


class ChatRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_user_chats(self, user_id: int) -> list[Chat]:
        result = await self.db.execute(
            select(Chat).where(Chat.user_id == user_id).order_by(Chat.updated_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_id(self, chat_id: int) -> Chat | None:
        result = await self.db.execute(
            select(Chat).where(Chat.id == chat_id).options(selectinload(Chat.messages))
        )
        return result.scalar_one_or_none()

    async def create(self, user_id: int, title: str = "New Chat") -> Chat:
        chat = Chat(user_id=user_id, title=title)
        self.db.add(chat)
        await self.db.commit()
        await self.db.refresh(chat)
        return chat

    async def update_title(self, chat: Chat, title: str) -> Chat:
        chat.title = title
        await self.db.commit()
        await self.db.refresh(chat)
        return chat

    async def delete(self, chat: Chat) -> None:
        await self.db.delete(chat)
        await self.db.commit()


class MessageRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_chat_messages(self, chat_id: int) -> list[Message]:
        result = await self.db.execute(
            select(Message).where(Message.chat_id == chat_id).order_by(Message.created_at)
        )
        return list(result.scalars().all())

    async def create(self, chat_id: int, role: str, content: str) -> Message:
        msg = Message(chat_id=chat_id, role=role, content=content)
        self.db.add(msg)
        await self.db.commit()
        await self.db.refresh(msg)
        return msg
