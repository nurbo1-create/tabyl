"""Soft delete for listings (FR-16, issue #40): nullable listings.deleted_at."""

import sqlalchemy as sa

from alembic import op

revision = "0003_listing_soft_delete"
down_revision = "0002_listing_color"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # A nullable column without constraints: SQLite adds it in place, existing rows stay NULL.
    op.add_column("listings", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("listings") as batch:
        batch.drop_column("deleted_at")
