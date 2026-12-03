"""SQLite models for users, sessions and listings."""

from datetime import UTC, date, datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    TypeDecorator,
    false,
)
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.schemas.listings import Category, Color, ContactMethod, ListingStatus, ListingType


class UTCDateTime(TypeDecorator[datetime]):
    """Store normalized UTC and restore timezone information when reading SQLite."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.utcoffset() is None:
            raise ValueError("Expected a timezone-aware datetime")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None


class Base(DeclarativeBase):
    type_annotation_map = {datetime: UTCDateTime()}


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    display_name: Mapped[str]
    created_at: Mapped[datetime]


class Session(Base):
    __tablename__ = "sessions"
    __table_args__ = (
        CheckConstraint(
            "length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'",
            name="ck_sessions_token_hash_sha256",
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime]
    created_at: Mapped[datetime]
    revoked_at: Mapped[datetime | None]


class Listing(Base):
    __tablename__ = "listings"
    __table_args__ = (Index("ix_listings_status_created_at", "status", "created_at"),)

    id: Mapped[UUID] = mapped_column(primary_key=True)
    owner_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    type: Mapped[ListingType] = mapped_column(
        Enum(ListingType, name="listing_type", native_enum=False, create_constraint=True),
        index=True,
    )
    status: Mapped[ListingStatus] = mapped_column(
        Enum(ListingStatus, name="listing_status", native_enum=False, create_constraint=True)
    )
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(2000))
    category: Mapped[Category] = mapped_column(
        Enum(Category, name="listing_category", native_enum=False, create_constraint=True),
        index=True,
    )
    color: Mapped[Color | None] = mapped_column(
        Enum(Color, name="listing_color", native_enum=False, create_constraint=True),
        index=True,
    )
    city: Mapped[str] = mapped_column(String(100), index=True)
    approximate_location: Mapped[str | None] = mapped_column(String(200))
    event_date: Mapped[date | None]
    contact_method: Mapped[ContactMethod | None] = mapped_column(
        Enum(
            ContactMethod, name="listing_contact_method", native_enum=False, create_constraint=True
        )
    )
    contact_value: Mapped[str | None] = mapped_column(String(100))
    contact_consent: Mapped[bool] = mapped_column(server_default=false())
    photo_path: Mapped[str | None]
    created_at: Mapped[datetime]
    updated_at: Mapped[datetime]
    # Soft delete (FR-16, #40): hidden everywhere once set; migration 0003.
    deleted_at: Mapped[datetime | None]
