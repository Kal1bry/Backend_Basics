from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.chat_repo import ChatRepository, MessageRepository
from app.services.llm_service import generate_response, stream_response


class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.chat_repo = ChatRepository(db)
        self.msg_repo = MessageRepository(db)

    async def list_chats(self, user_id: int):
        return await self.chat_repo.get_user_chats(user_id)

    async def create_chat(self, user_id: int, title: str = "New Chat"):
        return await self.chat_repo.create(user_id=user_id, title=title)

    async def get_chat(self, chat_id: int, user_id: int):
        chat = await self.chat_repo.get_by_id(chat_id)
        if not chat:
            raise HTTPException(status_code=404, detail="Chat not found")
        if chat.user_id != user_id:
            raise HTTPException(status_code=403, detail="Forbidden")
        return chat

    async def update_title(self, chat_id: int, user_id: int, title: str):
        chat = await self.get_chat(chat_id, user_id)
        return await self.chat_repo.update_title(chat, title)

    async def delete_chat(self, chat_id: int, user_id: int) -> None:
        chat = await self.get_chat(chat_id, user_id)
        await self.chat_repo.delete(chat)

    async def add_message(self, chat_id: int, user_id: int, role: str, content: str):
        await self.get_chat(chat_id, user_id)  # ownership check
        return await self.msg_repo.create(chat_id=chat_id, role=role, content=content)

    async def get_messages(self, chat_id: int, user_id: int):
        await self.get_chat(chat_id, user_id)  # ownership check
        return await self.msg_repo.get_chat_messages(chat_id)

    async def ask(self, chat_id: int, user_id: int, message: str):
        await self.add_message(chat_id, user_id, role="user", content=message)
        answer = await generate_response(message)
        return await self.add_message(chat_id, user_id, role="assistant", content=answer)

    async def stream_ask(self, chat_id: int, user_id: int, message: str):
        await self.add_message(chat_id, user_id, role="user", content=message)

        full_response = []
        async for token in stream_response(message):
            full_response.append(token)
            yield f"data: {token}\n\n"

        complete = "".join(full_response)
        await self.add_message(chat_id, user_id, role="assistant", content=complete)
        yield "data: [DONE]\n\n"
