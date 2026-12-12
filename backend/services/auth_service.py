from flask import current_app
from sqlalchemy import func

from extensions import db
from models import FacultyProfile, ParentProfile, User
from utils.validation import ValidationError, valid_email


def _account_role(user):
    account_type = (user.user_type or "").strip().lower()
    if account_type == "student":
        return "student" if user.student_profile else None
    if account_type == "parent":
        return "parent"
    if account_type in {"faculty", "coe"}:
        faculty = user.faculty_profile
        if faculty is None:
            return None
        coe_ids = current_app.config["COE_FACULTY_IDS"]
        return "coe" if faculty.staff_id.upper() in coe_ids else "faculty"
    return None


def faculty_portal_role(user, account_role):
    if account_role not in {"faculty", "coe"} or user.faculty_profile is None:
        return None
    if account_role == "coe":
        return "COE"

    raw_role = (user.faculty_profile.faculty_role or "").strip()
    normalized = " ".join(
        raw_role.replace("_", " ").replace("-", " ").upper().split()
    )
    if normalized in {"FA", "FACULTY ADVISOR"}:
        return "FA"
    if normalized == "BATCH COORDINATOR":
        return "Batch Coordinator"
    if normalized in {"HOD", "HEAD OF DEPARTMENT"}:
        return "HOD"
    return "Other Faculty"


def register_account(body):
    if "role" in body or "user_type" in body or "faculty_role" in body:
        raise ValidationError("Account roles are assigned by the server.")

    account_type = body.get("account_type")
    if not isinstance(account_type, str) or account_type.strip().lower() != "parent":
        raise ValidationError(
            "Student accounts must be activated from college records; faculty "
            "accounts require trusted provisioning."
        )
    account_type = "parent"

    login_id = body.get("login_id")
    full_name = body.get("full_name")
    password = body.get("password")
    if not isinstance(login_id, str) or not 3 <= len(login_id.strip()) <= 50:
        raise ValidationError("login_id must contain between 3 and 50 characters.")
    if not isinstance(full_name, str) or not 1 <= len(full_name.strip()) <= 150:
        raise ValidationError("full_name must contain between 1 and 150 characters.")
    if not isinstance(password, str) or len(password) < 10 or len(password) > 256:
        raise ValidationError("password must contain between 10 and 256 characters.")
    if not any(char.islower() for char in password) or not any(
        char.isupper() for char in password
    ) or not any(char.isdigit() for char in password):
        raise ValidationError("password must include uppercase, lowercase, and numeric characters.")

    email = body.get("email")
    if email is not None:
        if not valid_email(email):
            raise ValidationError("email must be a valid email address.")
        email = email.strip().lower()
        if len(email) > 150:
            raise ValidationError("email must be at most 150 characters.")

    phone = body.get("phone")
    if phone is not None and (
        not isinstance(phone, str) or len(phone.strip()) > 15
    ):
        raise ValidationError("phone must be a string of at most 15 characters.")

    login_id = login_id.strip()
    if User.query.filter(func.lower(User.login_id) == login_id.lower()).first():
        raise ValidationError("An account with this login_id already exists.")
    if email and User.query.filter(func.lower(User.email) == email).first():
        raise ValidationError("An account with this email already exists.")

    try:
        user = User(
            login_id=login_id,
            user_type=account_type,
            full_name=full_name.strip(),
            email=email,
            phone=phone.strip() if phone else None,
            is_active=True,
        )
        user.set_password(password)
        db.session.add(user)
        db.session.flush()
        db.session.add(ParentProfile(user_id=user.user_id))
        db.session.commit()
    except (ValidationError, IntegrityError):
        db.session.rollback()
        raise

    return user


def authenticate(login_id, password, portal=None):
    if not isinstance(login_id, str) or not login_id.strip():
        raise ValidationError("login_id is required.")
    if not isinstance(password, str) or not password:
        raise ValidationError("password is required.")
    if portal is not None and (
        not isinstance(portal, str)
        or portal.strip().lower() not in {"student", "parent", "faculty"}
    ):
        raise ValidationError("portal must be student, parent, or faculty.")

    lookup = login_id.strip()
    user = User.query.filter(func.lower(User.login_id) == lookup.lower()).first()
    if user is None:
        user = (
            User.query.join(FacultyProfile)
            .filter(func.lower(FacultyProfile.staff_id) == lookup.lower())
            .first()
        )
    if user is None or not user.is_active or not user.check_password(password):
        return None, None

    role = _account_role(user)
    if role is None:
        return None, None
    if portal is not None:
        requested = portal.strip().lower()
        if requested == "faculty":
            matches = role in {"faculty", "coe"}
        else:
            matches = role == requested
        if not matches:
            return None, None
    return user, role


def current_user(user_id):
    try:
        return db.session.get(User, int(user_id))
    except (TypeError, ValueError):
        return None
