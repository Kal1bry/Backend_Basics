from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db
from app.core.security import decode_token
from app.repositories.user_repo import UserRepository
from app.schemas.schemas import AskRequest, ChatCreate, ChatDetail, ChatOut, ChatUpdate, MessageOut
from app.services.chat_service import ChatService
from app.services.llm_service import generate_response, stream_response

router = APIRouter(prefix="/chats", tags=["chats"])


async def get_user_from_token_param(
    _token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    """Auth via query param — needed for EventSource which can't send headers."""
    try:
        payload = decode_token(_token)
        if payload.get("type") != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
        user_id = int(payload["sub"])
    except (JWTError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
    user = await UserRepository(db).get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
    return user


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
    """Non-streaming: save user message, generate, save assistant message, return it."""
    svc = ChatService(db)
    await svc.add_message(chat_id, current_user.id, role="user", content=body.message)
    answer = await generate_response(body.message)
    msg = await svc.add_message(chat_id, current_user.id, role="assistant", content=answer)
    return msg


@router.get("/{chat_id}/stream")
async def stream_ask(
    chat_id: int,
    message: str,
    current_user=Depends(get_user_from_token_param),
    db: AsyncSession = Depends(get_db),
):
    """Streaming SSE: saves user message upfront, streams LLM tokens, then saves full reply."""
    svc = ChatService(db)
    await svc.add_message(chat_id, current_user.id, role="user", content=message)

    async def event_stream():
        full_response = []
        async for token in stream_response(message):
            full_response.append(token)
            yield f"data: {token}\n\n"
        # Persist full assistant message after streaming
        complete = "".join(full_response)
        await svc.add_message(chat_id, current_user.id, role="assistant", content=complete)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
