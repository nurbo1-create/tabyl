"""Login brute-force limiter (BE-03, master plan 5.1, 11.2).

Counts failed logins in a sliding window, per email and per client address.
Over the limit, /auth/login answers 429 with Retry-After and does not even
check the password. A successful login clears the email's counter.

In-memory, per process: enough for the local demo; a shared store (Redis or the
database) is needed if the API ever runs as several processes.
"""

import math
import threading
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import datetime, timedelta


class LoginRateLimiter:
    def __init__(
        self,
        clock: Callable[[], datetime],
        max_per_email: int,
        max_per_ip: int,
        window: timedelta,
    ) -> None:
        self._now = clock
        self._max_email = max_per_email
        self._max_ip = max_per_ip
        self._window = window
        self._lock = threading.Lock()
        self._failures: dict[str, deque[datetime]] = defaultdict(deque)

    def _prune(self, key: str, now: datetime) -> deque[datetime]:
        events = self._failures[key]
        while events and now - events[0] >= self._window:
            events.popleft()
        return events

    def retry_after(self, email: str, ip: str) -> int | None:
        """Seconds to wait if this email or address is locked, else None."""
        now = self._now()
        with self._lock:
            waits = []
            for key, limit in ((f"email:{email}", self._max_email), (f"ip:{ip}", self._max_ip)):
                events = self._prune(key, now)
                if len(events) >= limit:
                    unlock = events[len(events) - limit] + self._window
                    waits.append(max(1, math.ceil((unlock - now).total_seconds())))
            return max(waits) if waits else None

    def record_failure(self, email: str, ip: str) -> None:
        now = self._now()
        with self._lock:
            self._failures[f"email:{email}"].append(now)
            self._failures[f"ip:{ip}"].append(now)

    def record_success(self, email: str) -> None:
        with self._lock:
            self._failures.pop(f"email:{email}", None)
