from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_current_user_from_token_param, get_db
from app.schemas.schemas import AskRequest, ChatCreate, ChatDetail, ChatOut, ChatUpdate, MessageOut
from app.services.chat_service import ChatService

router = APIRouter(prefix="/chats", tags=["chats"])


@router.get("", response_model=list[ChatOut])
async def list_chats(
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return await svc.list_chats(current_user.id)


@router.post("", response_model=ChatOut, status_code=201)
async def create_chat(
    body: ChatCreate,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return await svc.create_chat(user_id=current_user.id, title=body.title)


@router.get("/{chat_id}", response_model=ChatDetail)
async def get_chat(
    chat_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return await svc.get_chat(chat_id, current_user.id)


@router.patch("/{chat_id}", response_model=ChatOut)
async def update_chat(
    chat_id: int,
    body: ChatUpdate,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return await svc.update_title(chat_id, current_user.id, body.title)


@router.delete("/{chat_id}", status_code=204)
async def delete_chat(
    chat_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    await svc.delete_chat(chat_id, current_user.id)


@router.post("/{chat_id}/ask", response_model=MessageOut)
async def ask(
    chat_id: int,
    body: AskRequest,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return await svc.ask(chat_id, current_user.id, body.message)


@router.get("/{chat_id}/stream")
async def stream_ask(
    chat_id: int,
    message: str,
    current_user=Depends(get_current_user_from_token_param),
    db: AsyncSession = Depends(get_db),
):
    svc = ChatService(db)
    return StreamingResponse(
        svc.stream_ask(chat_id, current_user.id, message),
        media_type="text/event-stream",
    )
