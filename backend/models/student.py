from extensions import db
from .user import BIGINT_ID


class StudentProfile(db.Model):
    __tablename__ = "student_profiles"

    student_id = db.Column(BIGINT_ID, primary_key=True)
    user_id = db.Column(
        BIGINT_ID, db.ForeignKey("users.user_id"), nullable=False, unique=True
    )
    register_number = db.Column(db.String(50), nullable=False, unique=True)
    department_id = db.Column(
        db.Integer, db.ForeignKey("departments.department_id")
    )
    batch_year = db.Column(db.Integer)
    section = db.Column(db.String(10))
    semester = db.Column(db.Integer)
    faculty_advisor_id = db.Column(
        BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id")
    )

    user = db.relationship("User", back_populates="student_profile")
    department = db.relationship("Department")
    faculty_advisor = db.relationship(
        "FacultyProfile", foreign_keys=[faculty_advisor_id]
    )
    personal_info = db.relationship(
        "StudentPersonalInfo", back_populates="student", uselist=False
    )
    placement = db.relationship(
        "StudentPlacement", back_populates="student", uselist=False
    )
    registrations = db.relationship("StudentSubject", back_populates="student")
    attendance_records = db.relationship(
        "AttendanceRecord", back_populates="student"
    )
    marks = db.relationship("StudentMark", back_populates="student")
    results = db.relationship("ExamResult", back_populates="student")
    parent_links = db.relationship("ParentStudentLink", back_populates="student")
    academic_requests = db.relationship(
        "AcademicRequest", back_populates="student"
    )
    queries = db.relationship("StudentQuery", back_populates="student")


class StudentPersonalInfo(db.Model):
    __tablename__ = "student_personal_info"

    student_id = db.Column(
        BIGINT_ID,
        db.ForeignKey("student_profiles.student_id"),
        primary_key=True,
    )
    date_of_birth = db.Column(db.Date)
    gender = db.Column(db.String(30))
    address = db.Column(db.Text)
    emergency_contact_name = db.Column(db.String(150))
    emergency_contact_phone = db.Column(db.String(15))

    student = db.relationship("StudentProfile", back_populates="personal_info")


class Batch(db.Model):
    __tablename__ = "batches"
    __table_args__ = (
        db.UniqueConstraint("department_id", "start_year", "end_year"),
    )

    batch_id = db.Column(db.Integer, primary_key=True)
    department_id = db.Column(
        db.Integer, db.ForeignKey("departments.department_id"), nullable=False
    )
    batch_name = db.Column(db.String(80), nullable=False)
    start_year = db.Column(db.Integer, nullable=False)
    end_year = db.Column(db.Integer, nullable=False)

    department = db.relationship("Department")
    sections = db.relationship("Section", back_populates="batch")
    placements = db.relationship("StudentPlacement", back_populates="batch")


class Section(db.Model):
    __tablename__ = "sections"
    __table_args__ = (db.UniqueConstraint("batch_id", "section_code"),)

    section_id = db.Column(db.Integer, primary_key=True)
    batch_id = db.Column(
        db.Integer, db.ForeignKey("batches.batch_id"), nullable=False
    )
    section_code = db.Column(db.String(10), nullable=False)

    batch = db.relationship("Batch", back_populates="sections")
    placements = db.relationship("StudentPlacement", back_populates="section")
    timetable_entries = db.relationship(
        "TimetableEntry", back_populates="section"
    )


class StudentPlacement(db.Model):
    __tablename__ = "student_placements"

    student_id = db.Column(
        BIGINT_ID,
        db.ForeignKey("student_profiles.student_id"),
        primary_key=True,
    )
    batch_id = db.Column(
        db.Integer, db.ForeignKey("batches.batch_id"), nullable=False
    )
    section_id = db.Column(
        db.Integer, db.ForeignKey("sections.section_id"), nullable=False
    )

    student = db.relationship("StudentProfile", back_populates="placement")
    batch = db.relationship("Batch", back_populates="placements")
    section = db.relationship("Section", back_populates="placements")
