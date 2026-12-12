from functools import wraps

from flask_jwt_extended import get_jwt

from .responses import failure


def roles_required(*roles):
    allowed = frozenset(roles)

    def decorator(function):
        @wraps(function)
        def wrapped(*args, **kwargs):
            if get_jwt().get("role") not in allowed:
                return failure("You do not have permission to access this resource.", 403)
            return function(*args, **kwargs)

        return wrapped

    return decorator
