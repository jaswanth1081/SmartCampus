from datetime import datetime, timezone

from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db


BIGINT_ID = db.BigInteger().with_variant(db.Integer, "sqlite")


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"

    user_id = db.Column(BIGINT_ID, primary_key=True)
    login_id = db.Column(db.String(50), nullable=False, unique=True)
    password_hash = db.Column(db.Text, nullable=False)
    user_type = db.Column(db.String(20), nullable=False)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), unique=True)
    phone = db.Column(db.String(15))
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=utcnow)

    student_profile = db.relationship(
        "StudentProfile", back_populates="user", uselist=False
    )
    faculty_profile = db.relationship(
        "FacultyProfile", back_populates="user", uselist=False
    )
    parent_profile = db.relationship(
        "ParentProfile", back_populates="user", uselist=False
    )
    notifications = db.relationship("Notification", back_populates="user")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def public_dict(self):
        return {
            "user_id": self.user_id,
            "login_id": self.login_id,
            "user_type": self.user_type.lower(),
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "is_active": self.is_active,
        }


class TokenBlocklist(db.Model):
    __tablename__ = "token_blocklist"

    jti = db.Column(db.String(36), primary_key=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class StudentActivationChallenge(db.Model):
    __tablename__ = "student_activation_challenges"

    challenge_hash = db.Column(db.String(64), primary_key=True)
    student_id = db.Column(
        BIGINT_ID,
        db.ForeignKey("student_profiles.student_id", ondelete="CASCADE"),
    )
    verification_mode = db.Column(db.String(20), nullable=False)
    otp_hash = db.Column(db.String(64))
    expires_at = db.Column(db.DateTime, nullable=False, index=True)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    verified_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class StudentActivationRateLimit(db.Model):
    __tablename__ = "student_activation_rate_limits"

    bucket_hash = db.Column(db.String(64), primary_key=True)
    window_started_at = db.Column(db.DateTime, nullable=False, index=True)
    attempts = db.Column(db.Integer, nullable=False, default=0)
