from extensions import db
from .user import BIGINT_ID, utcnow


class Department(db.Model):
    __tablename__ = "departments"

    department_id = db.Column(db.Integer, primary_key=True)
    department_name = db.Column(db.String(150), nullable=False, unique=True)
    department_code = db.Column(db.String(20), nullable=False, unique=True)


class Subject(db.Model):
    __tablename__ = "subjects"

    subject_id = db.Column(BIGINT_ID, primary_key=True)
    subject_code = db.Column(db.String(30), nullable=False, unique=True)
    subject_name = db.Column(db.String(150), nullable=False)
    department_id = db.Column(
        db.Integer, db.ForeignKey("departments.department_id")
    )
    semester = db.Column(db.Integer, nullable=False)
    credits = db.Column(db.Numeric(3, 1), default=3)
    subject_type = db.Column(db.String(30), default="THEORY")

    department = db.relationship("Department")
    registrations = db.relationship("StudentSubject", back_populates="subject")
    allocations = db.relationship("FacultySubject", back_populates="subject")
    attendance_sessions = db.relationship(
        "AttendanceSession", back_populates="subject"
    )
    assessments = db.relationship("Assessment", back_populates="subject")
    examinations = db.relationship("Examination", back_populates="subject")


class StudentSubject(db.Model):
    __tablename__ = "student_subjects"
    __table_args__ = (
        db.UniqueConstraint("student_id", "subject_id", "academic_year"),
    )

    registration_id = db.Column(BIGINT_ID, primary_key=True)
    student_id = db.Column(BIGINT_ID, db.ForeignKey("student_profiles.student_id"))
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    academic_year = db.Column(db.String(20), nullable=False)
    registered_at = db.Column(db.DateTime, default=utcnow)

    student = db.relationship("StudentProfile", back_populates="registrations")
    subject = db.relationship("Subject", back_populates="registrations")


class FacultySubject(db.Model):
    __tablename__ = "faculty_subjects"
    __table_args__ = (
        db.UniqueConstraint("faculty_id", "subject_id", "academic_year"),
    )

    allocation_id = db.Column(BIGINT_ID, primary_key=True)
    faculty_id = db.Column(BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id"))
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    academic_year = db.Column(db.String(20), nullable=False)

    faculty = db.relationship("FacultyProfile", back_populates="allocations")
    subject = db.relationship("Subject", back_populates="allocations")


class AttendanceSession(db.Model):
    __tablename__ = "attendance_sessions"

    session_id = db.Column(BIGINT_ID, primary_key=True)
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    faculty_id = db.Column(BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id"))
    session_date = db.Column(db.Date, nullable=False)
    hour_number = db.Column(db.Integer)
    topic = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, default=utcnow)

    subject = db.relationship("Subject", back_populates="attendance_sessions")
    faculty = db.relationship("FacultyProfile", back_populates="attendance_sessions")
    records = db.relationship(
        "AttendanceRecord", back_populates="session", cascade="all, delete-orphan"
    )


class AttendanceRecord(db.Model):
    __tablename__ = "attendance_records"
    __table_args__ = (db.UniqueConstraint("session_id", "student_id"),)

    attendance_id = db.Column(BIGINT_ID, primary_key=True)
    session_id = db.Column(
        BIGINT_ID, db.ForeignKey("attendance_sessions.session_id")
    )
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id")
    )
    status = db.Column(db.String(15), nullable=False)

    session = db.relationship("AttendanceSession", back_populates="records")
    student = db.relationship("StudentProfile", back_populates="attendance_records")


class Assessment(db.Model):
    __tablename__ = "assessments"

    assessment_id = db.Column(BIGINT_ID, primary_key=True)
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    assessment_name = db.Column(db.String(100), nullable=False)
    assessment_type = db.Column(db.String(30))
    maximum_marks = db.Column(db.Numeric(6, 2), nullable=False)
    assessment_date = db.Column(db.Date)

    subject = db.relationship("Subject", back_populates="assessments")
    marks = db.relationship("StudentMark", back_populates="assessment")


class StudentMark(db.Model):
    __tablename__ = "student_marks"
    __table_args__ = (db.UniqueConstraint("assessment_id", "student_id"),)

    mark_id = db.Column(BIGINT_ID, primary_key=True)
    assessment_id = db.Column(BIGINT_ID, db.ForeignKey("assessments.assessment_id"))
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id")
    )
    marks_obtained = db.Column(db.Numeric(6, 2), nullable=False)
    remarks = db.Column(db.Text)

    assessment = db.relationship("Assessment", back_populates="marks")
    student = db.relationship("StudentProfile", back_populates="marks")


class SemesterMark(db.Model):
    __tablename__ = "semester_marks"
    __table_args__ = (
        db.UniqueConstraint("student_id", "subject_id", "semester", "academic_year"),
    )

    semester_mark_id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id"), nullable=False
    )
    subject_id = db.Column(
        BIGINT_ID, db.ForeignKey("subjects.subject_id"), nullable=False
    )
    semester = db.Column(db.Integer, nullable=False)
    academic_year = db.Column(db.String(20), nullable=False)
    marks_obtained = db.Column(db.Numeric(6, 2), nullable=False)
    maximum_marks = db.Column(db.Numeric(6, 2), nullable=False)
    grade = db.Column(db.String(5))

    student = db.relationship("StudentProfile")
    subject = db.relationship("Subject")


class Examination(db.Model):
    __tablename__ = "examinations"

    exam_id = db.Column(BIGINT_ID, primary_key=True)
    exam_name = db.Column(db.String(150), nullable=False)
    exam_type = db.Column(db.String(30))
    semester = db.Column(db.Integer)
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    exam_date = db.Column(db.Date)
    start_time = db.Column(db.Time)
    end_time = db.Column(db.Time)
    venue = db.Column(db.String(100))

    subject = db.relationship("Subject", back_populates="examinations")
    results = db.relationship("ExamResult", back_populates="examination")
    attendance = db.relationship(
        "ExaminationAttendance", back_populates="examination"
    )


class ExaminationAttendance(db.Model):
    __tablename__ = "examination_attendance"
    __table_args__ = (db.UniqueConstraint("exam_id", "student_id"),)

    exam_attendance_id = db.Column(db.Integer, primary_key=True)
    exam_id = db.Column(
        BIGINT_ID, db.ForeignKey("examinations.exam_id"), nullable=False
    )
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id"), nullable=False
    )
    status = db.Column(db.String(15), nullable=False)
    remarks = db.Column(db.String(250))

    examination = db.relationship("Examination", back_populates="attendance")
    student = db.relationship("StudentProfile")


class ExamResult(db.Model):
    __tablename__ = "exam_results"
    __table_args__ = (db.UniqueConstraint("student_id", "exam_id"),)

    result_id = db.Column(BIGINT_ID, primary_key=True)
    student_id = db.Column(BIGINT_ID, db.ForeignKey("student_profiles.student_id"))
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    exam_id = db.Column(BIGINT_ID, db.ForeignKey("examinations.exam_id"))
    marks_obtained = db.Column(db.Numeric(6, 2))
    grade = db.Column(db.String(5))
    result_status = db.Column(db.String(20))

    student = db.relationship("StudentProfile", back_populates="results")
    subject = db.relationship("Subject")
    examination = db.relationship("Examination", back_populates="results")


class TimetableEntry(db.Model):
    __tablename__ = "timetable_entries"

    timetable_id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.section_id"))
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    faculty_id = db.Column(BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id"))
    day_of_week = db.Column(db.Integer, nullable=False)
    start_time = db.Column(db.Time, nullable=False)
    end_time = db.Column(db.Time, nullable=False)
    room = db.Column(db.String(100))
    effective_from = db.Column(db.Date)
    effective_until = db.Column(db.Date)

    section = db.relationship("Section", back_populates="timetable_entries")
    subject = db.relationship("Subject")
    faculty = db.relationship("FacultyProfile")


class AcademicRequest(db.Model):
    __tablename__ = "academic_requests"

    request_id = db.Column(BIGINT_ID, primary_key=True)
    student_id = db.Column(BIGINT_ID, db.ForeignKey("student_profiles.student_id"))
    request_type = db.Column(db.String(50), nullable=False)
    subject = db.Column(db.String(200))
    description = db.Column(db.Text, nullable=False)
    supporting_document = db.Column(db.Text)
    current_stage = db.Column(db.String(30), default="FA")
    request_status = db.Column(db.String(30), default="PENDING")
    created_at = db.Column(db.DateTime, default=utcnow)

    student = db.relationship("StudentProfile", back_populates="academic_requests")


class RequestApproval(db.Model):
    __tablename__ = "request_approvals"

    approval_id = db.Column(BIGINT_ID, primary_key=True)
    request_id = db.Column(
        BIGINT_ID, db.ForeignKey("academic_requests.request_id")
    )
    faculty_id = db.Column(
        BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id")
    )
    approval_stage = db.Column(db.String(30), nullable=False)
    decision = db.Column(db.String(20), nullable=False)
    comments = db.Column(db.Text)
    decision_date = db.Column(db.DateTime, default=utcnow)

    request = db.relationship("AcademicRequest")
    faculty = db.relationship("FacultyProfile")


class StudentQuery(db.Model):
    __tablename__ = "student_queries"

    query_id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        BIGINT_ID, db.ForeignKey("student_profiles.student_id"), nullable=False
    )
    subject_id = db.Column(BIGINT_ID, db.ForeignKey("subjects.subject_id"))
    assigned_faculty_id = db.Column(
        BIGINT_ID, db.ForeignKey("faculty_profiles.faculty_id")
    )
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    reply = db.Column(db.Text)
    status = db.Column(db.String(20), nullable=False, default="OPEN")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        onupdate=utcnow,
    )

    student = db.relationship("StudentProfile", back_populates="queries")
    subject = db.relationship("Subject")
    assigned_faculty = db.relationship("FacultyProfile")


class Notification(db.Model):
    __tablename__ = "notifications"

    notification_id = db.Column(BIGINT_ID, primary_key=True)
    user_id = db.Column(BIGINT_ID, db.ForeignKey("users.user_id"))
    title = db.Column(db.String(200), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    user = db.relationship("User", back_populates="notifications")
