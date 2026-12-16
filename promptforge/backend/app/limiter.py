from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import get_settings


def _rate_limit_value() -> str:
    return f"{get_settings().rate_limit_per_minute}/minute"


def _daily_limit_value() -> str:
    return f"{get_settings().rate_limit_per_day}/day"


limiter = Limiter(key_func=get_remote_address)
rate_limit_string = _rate_limit_value
daily_generation_limit = limiter.shared_limit(
    _daily_limit_value, scope="generation-budget", key_func=lambda: "promptforge"
)
