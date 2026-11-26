from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.exceptions import not_found
from app.models import KnowledgeSpace, User
from app.schemas import KnowledgeSpaceCreate, KnowledgeSpaceResponse, KnowledgeSpaceUpdate

router = APIRouter(prefix="/api/v1/knowledge-spaces", tags=["knowledge-spaces"])


async def get_owned_space(db: AsyncSession, user: User, space_id: UUID) -> KnowledgeSpace:
    result = await db.execute(
        select(KnowledgeSpace).where(KnowledgeSpace.id == space_id, KnowledgeSpace.user_id == user.id)
    )
    space = result.scalar_one_or_none()
    if space is None:
        raise not_found("Knowledge space")
    return space


@router.post("", response_model=KnowledgeSpaceResponse, status_code=status.HTTP_201_CREATED)
async def create_space(
    payload: KnowledgeSpaceCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    space = KnowledgeSpace(user_id=user.id, name=payload.name.strip(), description=payload.description)
    db.add(space)
    await db.commit()
    await db.refresh(space)
    return space


@router.get("", response_model=list[KnowledgeSpaceResponse])
async def list_spaces(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(KnowledgeSpace).where(KnowledgeSpace.user_id == user.id).order_by(KnowledgeSpace.updated_at.desc())
    )
    return result.scalars().all()


@router.get("/{space_id}", response_model=KnowledgeSpaceResponse)
async def get_space(
    space_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await get_owned_space(db, user, space_id)


@router.patch("/{space_id}", response_model=KnowledgeSpaceResponse)
async def rename_space(
    space_id: UUID,
    payload: KnowledgeSpaceUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    space = await get_owned_space(db, user, space_id)
    if payload.name is not None:
        space.name = payload.name.strip()
    if payload.description is not None:
        space.description = payload.description
    await db.commit()
    await db.refresh(space)
    return space


@router.delete("/{space_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_space(
    space_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    space = await get_owned_space(db, user, space_id)
    await db.delete(space)
    await db.commit()
