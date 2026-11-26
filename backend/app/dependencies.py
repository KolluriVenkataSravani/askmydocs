from uuid import uuid4
from fastapi import Depends, Header
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.database import get_db


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    x_dev_user: str = Header(default="dev-user@example.com", alias="X-Dev-User"),
) -> User:
    result = await db.execute(select(User).where(User.email == x_dev_user))
    user = result.scalar_one_or_none()
    if user is None:
        user = User(email=x_dev_user, display_name=x_dev_user.split("@")[0])
        db.add(user)
        await db.flush()
    return user
