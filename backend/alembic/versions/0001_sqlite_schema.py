"""Create users, sessions and listings."""

import sqlalchemy as sa

from alembic import op

revision = "0001_sqlite_schema"
down_revision = None
branch_labels = None
depends_on = None

listing_type = sa.Enum(
    "LOST", "FOUND", name="listing_type", native_enum=False, create_constraint=True
)
listing_status = sa.Enum(
    "ACTIVE", "RETURNED", name="listing_status", native_enum=False, create_constraint=True
)
listing_category = sa.Enum(
    "DOCUMENTS",
    "ELECTRONICS",
    "KEYS",
    "CLOTHING",
    "PETS",
    "ACCESSORIES",
    "OTHER",
    name="listing_category",
    native_enum=False,
    create_constraint=True,
)
contact_method = sa.Enum(
    "PHONE",
    "EMAIL",
    "TELEGRAM",
    name="listing_contact_method",
    native_enum=False,
    create_constraint=True,
)


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("email", sa.String(), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(), nullable=False),
        sa.Column("display_name", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint(
            "length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'",
            name="ck_sessions_token_hash_sha256",
        ),
    )
    op.create_table(
        "listings",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("owner_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("type", listing_type, nullable=False),
        sa.Column("status", listing_status, nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("description", sa.String(2000), nullable=False),
        sa.Column("category", listing_category, nullable=False),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("approximate_location", sa.String(200)),
        sa.Column("event_date", sa.Date()),
        sa.Column("contact_method", contact_method),
        sa.Column("contact_value", sa.String(100)),
        sa.Column("contact_consent", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("photo_path", sa.String()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_listings_status_created_at", "listings", ["status", "created_at"])
    op.create_index("ix_listings_type", "listings", ["type"])
    op.create_index("ix_listings_category", "listings", ["category"])
    op.create_index("ix_listings_city", "listings", ["city"])


def downgrade() -> None:
    op.drop_table("listings")
    op.drop_table("sessions")
    op.drop_table("users")
