import re
from datetime import date

from flask import Blueprint, current_app, request
from flask_jwt_extended import (
    create_access_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import TokenBlocklist
from services.auth_service import (
    authenticate,
    current_user,
    faculty_portal_role,
    register_account,
)
from services.student_activation_service import (
    ActivationRateLimited,
    ActivationUnavailable,
    activate_student,
    begin_activation,
    confirm_activation,
)
from utils.responses import failure, success
from utils.validation import ValidationError, json_object


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    try:
        body = json_object(request)
        user = register_account(body)
    except ValidationError as error:
        return failure(str(error), 400)
    except IntegrityError:
        db.session.rollback()
        return failure("The account conflicts with an existing record.", 409)

    role = "parent"
    return success(
        {"user": user.public_dict(), "role": role},
        "Account registered successfully.",
        201,
    )


@auth_bp.post("/student-activation/verify")
def verify_student_activation():
    try:
        body = json_object(request)
        if set(body) != {"register_number", "date_of_birth"}:
            raise ValidationError("Register number and date of birth are required.")
        register_number = body.get("register_number")
        if (
            not isinstance(register_number, str)
            or not register_number.strip()
            or len(register_number.strip()) > 50
        ):
            raise ValidationError("Register number and date of birth are required.")
        raw_birth_date = body.get("date_of_birth")
        if (
            not isinstance(raw_birth_date, str)
            or re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_birth_date) is None
        ):
            raise ValidationError("Register number and date of birth are required.")
        try:
            birth_date = date.fromisoformat(raw_birth_date)
        except ValueError:
            raise ValidationError(
                "Register number and date of birth are required."
            ) from None

        (
            challenge_id,
            email_verification_available,
            development_mode,
        ) = begin_activation(register_number, birth_date)
    except ValidationError as error:
        return failure(str(error), 400)
    except ActivationRateLimited:
        return failure("Too many attempts. Please wait before trying again.", 429)
    except ActivationUnavailable:
        return failure(
            "Student activation is currently unavailable. Please contact campus support.",
            503,
        )

    return success(
        {
            "challenge_id": challenge_id,
            "email_verification_available": email_verification_available,
            "development_mode": development_mode,
        },
        "If the details match an eligible student record, continue with the "
        "verification method shown.",
        202,
    )


@auth_bp.post("/student-activation/confirm")
def confirm_student_activation():
    try:
        body = json_object(request)
        if set(body) != {"challenge_id", "code"}:
            raise ValidationError("Unable to verify these details.")
        challenge_id = body.get("challenge_id")
        code = body.get("code")
        if (
            not isinstance(challenge_id, str)
            or not isinstance(code, str)
            or (code != "" and re.fullmatch(r"[0-9]{6}", code) is None)
        ):
            raise ValidationError("Unable to verify these details.")
        student = confirm_activation(challenge_id, code)
    except ValidationError as error:
        return failure(str(error), 400)
    except ActivationUnavailable:
        return failure(
            "Student activation is currently unavailable. Please contact campus support.",
            503,
        )
    except ActivationRateLimited:
        return failure("Too many attempts. Please wait before trying again.", 429)

    if student is None:
        return failure("Unable to verify these details.", 400)
    return success({"student": student}, "Student record verified.")


@auth_bp.post("/student-activation/activate")
def activate_student_account():
    try:
        body = json_object(request)
        if set(body) != {
            "challenge_id",
            "password",
            "password_confirmation",
        }:
            raise ValidationError(
                "Challenge, password, and password confirmation are required."
            )
        activated = activate_student(
            body.get("challenge_id"),
            body.get("password"),
            body.get("password_confirmation"),
        )
    except ValidationError as error:
        return failure(str(error), 400)
    except ActivationUnavailable:
        return failure(
            "Student activation is currently unavailable. Please contact campus support.",
            503,
        )

    if not activated:
        return failure(
            "Unable to activate this account. Start again or contact campus support.",
            400,
        )
    return success(
        {"activated": True},
        "Student account activated. You can now sign in.",
    )


@auth_bp.post("/login")
def login():
    try:
        body = json_object(request)
        if "role" in body or "user_type" in body or "faculty_role" in body:
            raise ValidationError("Account roles are determined by the server.")
        login_id = body.get("login_id")
        staff_id = body.get("staff_id")
        if login_id is not None and staff_id is not None and login_id != staff_id:
            raise ValidationError("Provide either login_id or staff_id, not both.")
        user, role = authenticate(
            login_id if login_id is not None else staff_id,
            body.get("password"),
            body.get("portal"),
        )
    except ValidationError as error:
        return failure(str(error), 400)
    if user is None:
        return failure("Invalid credentials or portal.", 401)

    token = create_access_token(
        identity=str(user.user_id),
        additional_claims={"role": role},
    )
    dashboard = "coe" if role == "coe" else role
    return success(
        {
            "access_token": token,
            "token_type": "Bearer",
            "role": role,
            "faculty_role": faculty_portal_role(user, role),
            "redirect": f"/{dashboard}/dashboard",
            "user": user.public_dict(),
        },
        "Login successful.",
    )


@auth_bp.get("/me")
@jwt_required()
def me():
    user = current_user(get_jwt_identity())
    if user is None or not user.is_active:
        return failure("Account is unavailable.", 401)
    return success(
        {
            "user": user.public_dict(),
            "role": get_jwt().get("role"),
            "faculty_role": faculty_portal_role(user, get_jwt().get("role")),
        }
    )


@auth_bp.post("/logout")
@jwt_required()
def logout():
    token_id = get_jwt().get("jti")
    if not token_id:
        current_app.logger.error("Authenticated JWT was missing its jti claim.")
        return failure("Unable to revoke this token.", 500)
    db.session.add(TokenBlocklist(jti=token_id))
    db.session.commit()
    return success(message="Logout successful.")
