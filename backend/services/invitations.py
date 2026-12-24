import hashlib
import secrets

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 16


def generate_invitation_code() -> str:
    code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))

    return "-".join(code[i : i + 4] for i in range(0, CODE_LENGTH, 4))


def hash_invitation_code(code: str) -> bytes:
    normalized = code.strip().upper().replace("-", "")

    if len(normalized) != CODE_LENGTH or any(char not in CODE_ALPHABET for char in normalized):
        raise ValueError("Invalid invitation code")

    return hashlib.sha256(normalized.encode()).digest()
