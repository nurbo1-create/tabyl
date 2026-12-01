"""PostgreSQL models for users, sessions and listings."""

from datetime import date, datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKey, Index, String, false
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.schemas.listings import Category, ContactMethod, ListingStatus, ListingType


class Base(DeclarativeBase):
    type_annotation_map = {datetime: DateTime(timezone=True)}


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
        CheckConstraint("token_hash ~ '^[0-9a-f]{64}$'", name="ck_sessions_token_hash_sha256"),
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
    type: Mapped[ListingType] = mapped_column(Enum(ListingType, name="listing_type"), index=True)
    status: Mapped[ListingStatus] = mapped_column(Enum(ListingStatus, name="listing_status"))
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(2000))
    category: Mapped[Category] = mapped_column(Enum(Category, name="listing_category"), index=True)
    city: Mapped[str] = mapped_column(String(100), index=True)
    approximate_location: Mapped[str | None] = mapped_column(String(200))
    event_date: Mapped[date | None]
    contact_method: Mapped[ContactMethod | None] = mapped_column(
        Enum(ContactMethod, name="listing_contact_method")
    )
    contact_value: Mapped[str | None] = mapped_column(String(100))
    contact_consent: Mapped[bool] = mapped_column(server_default=false())
    photo_path: Mapped[str | None]
    created_at: Mapped[datetime]
    updated_at: Mapped[datetime]
