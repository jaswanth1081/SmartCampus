from sqlalchemy.orm import foreign

from extensions import db
from .user import BIGINT_ID


class ParentProfile(db.Model):
    __tablename__ = "parent_profiles"

    parent_id = db.Column(BIGINT_ID, primary_key=True)
    user_id = db.Column(
        BIGINT_ID, db.ForeignKey("users.user_id"), nullable=False, unique=True
    )
    occupation = db.Column(db.String(100))
    address = db.Column(db.Text)

    user = db.relationship("User", back_populates="parent_profile")
    student_links = db.relationship(
        "ParentStudentLink",
        primaryjoin="ParentProfile.user_id == foreign(ParentStudentLink.parent_user_id)",
        back_populates="parent",
    )


class ParentStudentLink(db.Model):
    __tablename__ = "parent_student_links"
    __table_args__ = (
        db.UniqueConstraint("parent_user_id", "student_id"),
    )

    link_id = db.Column(BIGINT_ID, primary_key=True)
    parent_user_id = db.Column(
        BIGINT_ID, db.ForeignKey("users.user_id"), nullable=False
    )
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id"), nullable=False
    )
    relationship = db.Column(db.String(30))

    parent = db.relationship(
        "ParentProfile",
        primaryjoin="foreign(ParentStudentLink.parent_user_id) == ParentProfile.user_id",
        back_populates="student_links",
    )
    student = db.relationship("StudentProfile", back_populates="parent_links")
