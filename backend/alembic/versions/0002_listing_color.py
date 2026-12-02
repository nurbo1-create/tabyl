"""Add the item colour to listings (Lab 5, WBS 1.4.2: filter by colour)."""

import sqlalchemy as sa

from alembic import op

revision = "0002_listing_color"
down_revision = "0001_sqlite_schema"
branch_labels = None
depends_on = None

listing_color = sa.Enum(
    "BLACK",
    "WHITE",
    "GRAY",
    "RED",
    "BLUE",
    "GREEN",
    "YELLOW",
    "BROWN",
    "OTHER",
    name="listing_color",
    native_enum=False,
    create_constraint=True,
)


def upgrade() -> None:
    # SQLite cannot add a CHECK constraint in place: batch mode rebuilds the table.
    with op.batch_alter_table("listings") as batch:
        batch.add_column(sa.Column("color", listing_color))
    op.create_index("ix_listings_color", "listings", ["color"])


def downgrade() -> None:
    op.drop_index("ix_listings_color", table_name="listings")
    with op.batch_alter_table("listings") as batch:
        batch.drop_constraint("listing_color", type_="check")
        batch.drop_column("color")
