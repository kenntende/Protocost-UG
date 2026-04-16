from collections.abc import AsyncIterator
from decimal import Decimal
from typing import Literal

from protocost_shared.settings import CommonSettings
from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

settings = CommonSettings()
engine = create_async_engine(settings.database_url, future=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class CatalogBase(DeclarativeBase):
    pass


class ProjectORM(CatalogBase):
    __tablename__ = "projects"

    project_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", nullable=False)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
    items: Mapped[list["ProjectItemORM"]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
    )


class ProjectItemORM(CatalogBase):
    __tablename__ = "project_items"

    item_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("projects.project_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    component_name: Mapped[str] = mapped_column(String(250), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    vendor_slug: Mapped[Literal["bbiri-centre", "jumia"]] = mapped_column(String(40), nullable=False)
    unit_price_ugx: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    total_price_ugx: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    product_url: Mapped[str] = mapped_column(Text, nullable=False)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    stock_status: Mapped[str] = mapped_column(String(50), nullable=False, default="unknown")
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="electronics")
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    project: Mapped[ProjectORM] = relationship(back_populates="items")


async def init_db() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(CatalogBase.metadata.create_all)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
