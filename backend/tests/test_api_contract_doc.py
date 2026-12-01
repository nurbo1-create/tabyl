"""BE-08: docs/api-contract.md must describe every operation the API actually exposes.

If someone adds or renames an endpoint without updating the contract
(master plan 5.4), this test fails.
"""

import re
from pathlib import Path

from fastapi.testclient import TestClient

CONTRACT = Path(__file__).resolve().parents[2] / "docs" / "api-contract.md"
API_PREFIX = "/api/v1"


def documented_operations() -> set[tuple[str, str]]:
    text = CONTRACT.read_text(encoding="utf-8")
    # Headings like: #### `POST /auth/login` ...
    found = re.findall(r"^#### `(GET|POST|PUT|PATCH|DELETE) (/[^`\s]*)`", text, flags=re.M)
    return {(method, path) for method, path in found}


def test_contract_file_exists() -> None:
    assert CONTRACT.is_file(), CONTRACT


def test_every_openapi_operation_is_documented(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()
    documented = documented_operations()

    missing = []
    for path, operations in schema["paths"].items():
        short = path.removeprefix(API_PREFIX)
        for method in operations:
            if (method.upper(), short) not in documented:
                missing.append(f"{method.upper()} {path}")

    assert not missing, f"Add to docs/api-contract.md: {missing}"


def test_contract_has_no_stale_operations(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()
    real = {
        (method.upper(), path.removeprefix(API_PREFIX))
        for path, operations in schema["paths"].items()
        for method in operations
    }

    stale = documented_operations() - real
    assert not stale, f"Documented but not in the API: {stale}"
