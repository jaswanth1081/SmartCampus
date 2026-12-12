import re
from datetime import date, time
from decimal import Decimal, InvalidOperation


class ValidationError(ValueError):
    pass


def json_object(request):
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def required_text(body, key, maximum, minimum=1):
    value = body.get(key)
    if not isinstance(value, str):
        raise ValidationError(f"{key} must be a string.")
    value = value.strip()
    if not minimum <= len(value) <= maximum:
        raise ValidationError(
            f"{key} must contain between {minimum} and {maximum} characters."
        )
    return value


def optional_text(body, key, maximum):
    value = body.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValidationError(f"{key} must be a string.")
    value = value.strip()
    if len(value) > maximum:
        raise ValidationError(f"{key} must be at most {maximum} characters.")
    return value or None


def integer_value(value, field, minimum=None, maximum=None, optional=False):
    if value is None and optional:
        return None
    if isinstance(value, bool):
        raise ValidationError(f"{field} must be an integer.")
    try:
        result = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{field} must be an integer.") from None
    if isinstance(value, float) and not value.is_integer():
        raise ValidationError(f"{field} must be an integer.")
    if minimum is not None and result < minimum:
        raise ValidationError(f"{field} must be at least {minimum}.")
    if maximum is not None and result > maximum:
        raise ValidationError(f"{field} must be at most {maximum}.")
    return result


def decimal_value(value, field, minimum=None, maximum=None):
    if isinstance(value, bool):
        raise ValidationError(f"{field} must be numeric.")
    try:
        result = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError(f"{field} must be numeric.") from None
    if not result.is_finite():
        raise ValidationError(f"{field} must be a finite number.")
    if minimum is not None and result < Decimal(str(minimum)):
        raise ValidationError(f"{field} must be at least {minimum}.")
    if maximum is not None and result > Decimal(str(maximum)):
        raise ValidationError(f"{field} must be at most {maximum}.")
    return result


def iso_date(value, field, optional=False):
    if value is None and optional:
        return None
    if not isinstance(value, str):
        raise ValidationError(f"{field} must be an ISO date (YYYY-MM-DD).")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError(f"{field} must be an ISO date (YYYY-MM-DD).") from None


def iso_time(value, field, optional=False):
    if value is None and optional:
        return None
    if not isinstance(value, str):
        raise ValidationError(f"{field} must be an ISO time (HH:MM).")
    try:
        return time.fromisoformat(value)
    except ValueError:
        raise ValidationError(f"{field} must be an ISO time (HH:MM).") from None


def valid_email(value):
    return isinstance(value, str) and re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", value
    ) is not None
