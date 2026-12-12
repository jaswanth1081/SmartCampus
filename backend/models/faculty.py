from extensions import db
from .user import BIGINT_ID


class FacultyProfile(db.Model):
    __tablename__ = "faculty_profiles"

    faculty_id = db.Column(BIGINT_ID, primary_key=True)
    user_id = db.Column(
        BIGINT_ID, db.ForeignKey("users.user_id"), nullable=False, unique=True
    )
    staff_id = db.Column(db.String(50), nullable=False, unique=True)
    department_id = db.Column(
        db.Integer, db.ForeignKey("departments.department_id")
    )
    faculty_role = db.Column(db.String(30), nullable=False)
    block_name = db.Column(db.String(50))
    floor_number = db.Column(db.String(20))
    room_number = db.Column(db.String(30))
    cabin_number = db.Column(db.String(30))
    availability_status = db.Column(db.String(20), default="UNKNOWN")

    user = db.relationship("User", back_populates="faculty_profile")
    department = db.relationship("Department")
    allocations = db.relationship("FacultySubject", back_populates="faculty")
    attendance_sessions = db.relationship(
        "AttendanceSession", back_populates="faculty"
    )
