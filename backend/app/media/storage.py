"""Photo files on local disk / Docker volume (master plan 6.3).

Demo storage only — not a production store with durability guarantees; swap
for S3-compatible storage later. Files get random UUID names; the user's file
name is never used, and the internal path is never exposed in the API.
"""

import os
import re
import tempfile
import uuid
from pathlib import Path

# Only names this module generates are ever read or deleted.
FILENAME_RE = re.compile(r"^[0-9a-f]{32}\.(jpg|png|webp)$")


class MediaStorage:
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()

    def save(self, data: bytes, extension: str) -> str:
        self.root.mkdir(parents=True, exist_ok=True)
        name = f"{uuid.uuid4().hex}.{extension}"
        # Write to a temp file, then rename: a reader never sees a half-written photo.
        fd, tmp = tempfile.mkstemp(dir=self.root, prefix=".upload-")
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(data)
            os.chmod(tmp, 0o644)  # mkstemp creates 0600; a reverse proxy may need to read it
            os.replace(tmp, self.root / name)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise
        return name

    def path_for(self, name: str) -> Path | None:
        """Absolute path of a stored photo, or None for anything that is not one."""
        if not FILENAME_RE.fullmatch(name):
            return None
        path = self.root / name
        return path if path.is_file() else None

    def delete(self, name: str | None) -> None:
        if name and FILENAME_RE.fullmatch(name):
            (self.root / name).unlink(missing_ok=True)
