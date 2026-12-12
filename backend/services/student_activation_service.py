import hashlib
import hmac
import secrets
import smtplib
import ssl
from datetime import date, timedelta
from email.message import EmailMessage

from flask import current_app
from sqlalchemy import case, delete, func
from sqlalchemy.dialects.postgresql import insert as postgresql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import (
    StudentActivationChallenge,
    StudentActivationRateLimit,
    StudentProfile,
    StudentSubject,
    User,
)
from models.user import utcnow
from utils.validation import ValidationError


CHALLENGE_TTL = timedelta(minutes=10)
VERIFY_ATTEMPT_WINDOW = timedelta(hours=1)
VERIFY_ATTEMPT_LIMIT = 5
CHALLENGE_ATTEMPT_LIMIT = 5


class ActivationUnavailable(Exception):
    pass


class ActivationRateLimited(Exception):
    pass


def _secret_key():
    secret = current_app.config.get("SECRET_KEY")
    if not isinstance(secret, str) or not secret:
        raise ActivationUnavailable
    return secret.encode("utf-8")


def _digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _otp_digest(challenge_hash, code):
    message = f"{challenge_hash}:{code}".encode("utf-8")
    return hmac.new(_secret_key(), message, hashlib.sha256).hexdigest()


def _otp_delivery_ready():
    if not current_app.config.get("STUDENT_ACTIVATION_OTP_ENABLED", False):
        return False
    test_sender = current_app.config.get("STUDENT_ACTIVATION_OTP_SENDER")
    if current_app.testing and callable(test_sender):
        return True
    if current_app.config.get("APP_ENV") == "development":
        return False

    host = current_app.config.get("STUDENT_ACTIVATION_SMTP_HOST")
    sender = current_app.config.get("STUDENT_ACTIVATION_SMTP_FROM")
    username = current_app.config.get("STUDENT_ACTIVATION_SMTP_USERNAME")
    password = current_app.config.get("STUDENT_ACTIVATION_SMTP_PASSWORD")
    return bool(host and sender and (bool(username) == bool(password)))


def _development_without_email():
    return (
        current_app.config.get("APP_ENV") == "development"
        and not _otp_delivery_ready()
    )


def _is_development_synthetic_profile(profile):
    user = profile.user
    return (
        current_app.config.get("APP_ENV") == "development"
        and profile.register_number.upper().startswith("DEV-TEST-")
        and user is not None
        and user.login_id.upper().startswith("PENDING-DEV-TEST-")
        and user.email is not None
        and user.email.lower().endswith("@example.invalid")
    )


def _send_otp(destination, code):
    test_sender = current_app.config.get("STUDENT_ACTIVATION_OTP_SENDER")
    if current_app.testing and callable(test_sender):
        test_sender(destination, code)
        return

    message = EmailMessage()
    message["Subject"] = "Smart Campus account activation code"
    message["From"] = current_app.config["STUDENT_ACTIVATION_SMTP_FROM"]
    message["To"] = destination
    message.set_content(
        "Use this one-time code to activate your Smart Campus account: "
        f"{code}\n\nThe code expires in 10 minutes. If you did not request "
        "this, you can ignore this message."
    )

    try:
        with smtplib.SMTP(
            current_app.config["STUDENT_ACTIVATION_SMTP_HOST"],
            int(current_app.config.get("STUDENT_ACTIVATION_SMTP_PORT", 587)),
            timeout=10,
        ) as server:
            server.ehlo()
            server.starttls(context=ssl.create_default_context())
            server.ehlo()
            username = current_app.config.get("STUDENT_ACTIVATION_SMTP_USERNAME")
            password = current_app.config.get("STUDENT_ACTIVATION_SMTP_PASSWORD")
            if username and password:
                server.login(username, password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise ActivationUnavailable from error


def _consume_rate_limit(identifier, action, limit, window):
    bucket = hmac.new(
        _secret_key(),
        f"student-activation:{action}:{identifier}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    now = utcnow()
    cutoff = now - window
    table = StudentActivationRateLimit.__table__
    values = {
        "bucket_hash": bucket,
        "window_started_at": now,
        "attempts": 1,
    }
    reset_window = table.c.window_started_at <= cutoff
    updates = {
        "window_started_at": case(
            (reset_window, now), else_=table.c.window_started_at
        ),
        "attempts": case(
            (reset_window, 1), else_=table.c.attempts + 1
        ),
    }

    dialect = db.engine.dialect.name
    if dialect == "postgresql":
        statement = postgresql_insert(table).values(**values)
    elif dialect == "sqlite":
        statement = sqlite_insert(table).values(**values)
    else:
        raise ActivationUnavailable
    statement = statement.on_conflict_do_update(
        index_elements=["bucket_hash"],
        set_=updates,
    )

    db.session.execute(statement)
    db.session.execute(
        delete(StudentActivationRateLimit).where(
            StudentActivationRateLimit.window_started_at < now - timedelta(days=2)
        )
    )
    db.session.commit()
    bucket_row = db.session.get(StudentActivationRateLimit, bucket)
    return bucket_row is not None and bucket_row.attempts <= limit


def _eligible_profile(register_number, birth_date):
    profiles = (
        StudentProfile.query.filter(
            func.upper(func.trim(StudentProfile.register_number))
            == register_number
        )
        .limit(2)
        .all()
    )
    if len(profiles) != 1:
        return None

    profile = profiles[0]
    user = profile.user
    personal_info = profile.personal_info
    if (
        user is None
        or user.user_type.strip().lower() != "student"
        or user.is_active is not False
        or personal_info is None
        or personal_info.date_of_birth != birth_date
        or not user.email
    ):
        return None
    return profile


def begin_activation(register_number, birth_date):
    otp_ready = _otp_delivery_ready()
    development_without_email = _development_without_email()
    if not otp_ready and not development_without_email:
        raise ActivationUnavailable
    normalized_register_number = register_number.strip().upper()
    if not _consume_rate_limit(
        normalized_register_number,
        "verify",
        VERIFY_ATTEMPT_LIMIT,
        VERIFY_ATTEMPT_WINDOW,
    ):
        raise ActivationRateLimited

    profile = _eligible_profile(normalized_register_number, birth_date)
    development_verified = (
        development_without_email
        and profile is not None
        and _is_development_synthetic_profile(profile)
    )
    otp_eligible = otp_ready and profile is not None
    challenge_id = secrets.token_urlsafe(32)
    challenge_hash = _digest(challenge_id)
    code = f"{secrets.randbelow(1_000_000):06d}"
    now = utcnow()
    challenge = StudentActivationChallenge(
        challenge_hash=challenge_hash,
        student_id=(
            profile.student_id
            if otp_eligible or development_verified
            else None
        ),
        verification_mode=(
            "email_otp" if otp_ready else "development_dob"
        ),
        otp_hash=(
            _otp_digest(challenge_hash, code) if otp_eligible else None
        ),
        expires_at=now + CHALLENGE_TTL,
    )

    db.session.execute(
        delete(StudentActivationChallenge).where(
            StudentActivationChallenge.expires_at < now
        )
    )
    db.session.add(challenge)
    db.session.commit()

    if otp_eligible:
        try:
            _send_otp(profile.user.email, code)
        except ActivationUnavailable:
            current_app.logger.error(
                "Student activation OTP delivery failed."
            )
            db.session.delete(challenge)
            db.session.commit()

    return challenge_id, otp_ready, development_without_email


def _profile_preview(profile):
    academic_years = {
        value
        for (value,) in db.session.query(StudentSubject.academic_year)
        .filter(StudentSubject.student_id == profile.student_id)
        .distinct()
        .all()
    }
    placement = profile.placement
    batch = placement.batch if placement is not None else None

    return {
        "full_name": profile.user.full_name,
        "register_number": profile.register_number,
        "department": (
            profile.department.department_name if profile.department else None
        ),
        "batch": batch.batch_name if batch else None,
        "academic_year": (
            next(iter(academic_years)) if len(academic_years) == 1 else None
        ),
        "semester": profile.semester,
        "college_email": profile.user.email or None,
    }


def confirm_activation(challenge_id, code):
    otp_ready = _otp_delivery_ready()
    development_without_email = _development_without_email()
    if not otp_ready and not development_without_email:
        raise ActivationUnavailable
    if not isinstance(challenge_id, str) or len(challenge_id) > 100:
        return None
    challenge_hash = _digest(challenge_id)
    challenge = (
        StudentActivationChallenge.query.filter_by(
            challenge_hash=challenge_hash
        )
        .with_for_update()
        .first()
    )
    now = utcnow()
    if (
        challenge is None
        or challenge.expires_at <= now
        or challenge.student_id is None
        or challenge.verified_at is not None
        or challenge.attempts >= CHALLENGE_ATTEMPT_LIMIT
    ):
        return None

    if challenge.verification_mode == "development_dob":
        if not development_without_email:
            return None
        profile = db.session.get(StudentProfile, challenge.student_id)
        if (
            profile is None
            or not _is_development_synthetic_profile(profile)
            or profile.user.is_active is not False
        ):
            return None
        challenge.verified_at = now
        preview = _profile_preview(profile)
        db.session.commit()
        return preview

    if (
        challenge.verification_mode != "email_otp"
        or not otp_ready
        or challenge.otp_hash is None
    ):
        return None
    challenge.attempts += 1
    expected_hash = _otp_digest(challenge_hash, code)
    if not hmac.compare_digest(challenge.otp_hash, expected_hash):
        db.session.commit()
        return None

    if challenge.verified_at is None:
        challenge.verified_at = now
    challenge.otp_hash = None
    profile = db.session.get(StudentProfile, challenge.student_id)
    if (
        profile is None
        or profile.user is None
        or profile.user.is_active is not False
    ):
        db.session.commit()
        return None

    preview = _profile_preview(profile)
    db.session.commit()
    return preview


def activate_student(challenge_id, password, password_confirmation):
    otp_ready = _otp_delivery_ready()
    development_without_email = _development_without_email()
    if not otp_ready and not development_without_email:
        raise ActivationUnavailable
    if (
        not isinstance(password, str)
        or not 10 <= len(password) <= 256
        or not any(character.islower() for character in password)
        or not any(character.isupper() for character in password)
        or not any(character.isdigit() for character in password)
    ):
        raise ValidationError(
            "Password must be 10–256 characters and include uppercase, "
            "lowercase, and numeric characters."
        )
    if password != password_confirmation:
        raise ValidationError("Password confirmation does not match.")
    if not isinstance(challenge_id, str) or len(challenge_id) > 100:
        return False

    challenge_hash = _digest(challenge_id)
    challenge = (
        StudentActivationChallenge.query.filter_by(
            challenge_hash=challenge_hash
        )
        .with_for_update()
        .first()
    )
    now = utcnow()
    if (
        challenge is None
        or challenge.verified_at is None
        or challenge.expires_at <= now
        or challenge.student_id is None
    ):
        return False

    profile = (
        StudentProfile.query.filter_by(student_id=challenge.student_id)
        .with_for_update()
        .first()
    )
    user = (
        User.query.filter_by(user_id=profile.user_id)
        .with_for_update()
        .first()
        if profile is not None
        else None
    )
    if (
        profile is None
        or user is None
        or user.user_type.strip().lower() != "student"
        or user.is_active is not False
    ):
        return False
    if challenge.verification_mode == "development_dob":
        if (
            not development_without_email
            or not _is_development_synthetic_profile(profile)
        ):
            return False
    elif challenge.verification_mode == "email_otp":
        if not otp_ready or challenge.otp_hash is not None:
            return False
    else:
        return False

    login_id = profile.register_number.strip()
    duplicate_login = User.query.filter(
        func.lower(User.login_id) == login_id.lower(),
        User.user_id != user.user_id,
    ).first()
    if duplicate_login is not None:
        return False

    user.login_id = login_id
    user.set_password(password)
    user.is_active = True
    db.session.execute(
        delete(StudentActivationChallenge).where(
            StudentActivationChallenge.student_id == profile.student_id
        )
    )
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return False
    return True
