from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import (
    AcademicRequest,
    Assessment,
    AttendanceRecord,
    AttendanceSession,
    FacultySubject,
    Notification,
    RequestApproval,
    StudentMark,
    StudentProfile,
    StudentQuery,
    StudentSubject,
    Subject,
    User,
)
from services.academic_service import (
    academic_request_for_faculty,
    add_notification,
    faculty_has_subject,
    faculty_profile_for_user,
    json_value,
    registered_student_ids,
    subject_data,
)
from utils.decorators import roles_required
from utils.responses import failure, success
from utils.validation import (
    ValidationError,
    decimal_value,
    integer_value,
    iso_date,
    json_object,
    optional_text,
    required_text,
)


faculty_bp = Blueprint("faculty", __name__, url_prefix="/api/faculty")
ATTENDANCE_STATUSES = {"PRESENT", "ABSENT", "LATE", "EXCUSED"}


def _faculty():
    return faculty_profile_for_user(int(get_jwt_identity()))


def _registered_ids(subject_id, student_ids):
    registered = registered_student_ids(subject_id, student_ids)
    if registered != set(student_ids):
        return False
    return True


@faculty_bp.get("/profile")
@jwt_required()
@roles_required("faculty")
def profile():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    department = faculty.department
    return success(
        {
            "faculty_id": faculty.faculty_id,
            "staff_id": faculty.staff_id,
            "faculty_role": faculty.faculty_role,
            "availability_status": faculty.availability_status,
            "user": faculty.user.public_dict(),
            "department": (
                {
                    "department_id": department.department_id,
                    "department_name": department.department_name,
                    "department_code": department.department_code,
                }
                if department
                else None
            ),
            "office": {
                "block": faculty.block_name,
                "floor": faculty.floor_number,
                "room": faculty.room_number,
                "cabin": faculty.cabin_number,
            },
        }
    )


@faculty_bp.post("/availability")
@jwt_required()
@roles_required("faculty")
def update_availability():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        status = required_text(body, "availability_status", 20).upper()
        if status not in {"AVAILABLE", "BUSY", "UNAVAILABLE"}:
            raise ValidationError(
                "availability_status must be AVAILABLE, BUSY, or UNAVAILABLE."
            )
    except ValidationError as error:
        return failure(str(error), 400)
    faculty.availability_status = status
    db.session.commit()
    return success(
        {"availability_status": faculty.availability_status},
        "Availability updated.",
    )


@faculty_bp.get("/subjects")
@jwt_required()
@roles_required("faculty")
def subjects():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    allocations = (
        db.session.query(FacultySubject, Subject)
        .join(Subject, FacultySubject.subject_id == Subject.subject_id)
        .filter(FacultySubject.faculty_id == faculty.faculty_id)
        .order_by(Subject.semester, Subject.subject_code)
        .all()
    )
    return success(
        [
            {
                **subject_data(subject),
                "academic_year": allocation.academic_year,
                "allocation_id": allocation.allocation_id,
            }
            for allocation, subject in allocations
        ]
    )


@faculty_bp.get("/assessments")
@jwt_required()
@roles_required("faculty")
def assessments():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    subject_arg = request.args.get("subject_id")
    query = (
        Assessment.query.join(Subject)
        .join(FacultySubject, FacultySubject.subject_id == Subject.subject_id)
        .filter(FacultySubject.faculty_id == faculty.faculty_id)
    )
    if subject_arg:
        try:
            subject_id = integer_value(subject_arg, "subject_id", minimum=1)
        except ValidationError as error:
            return failure(str(error), 400)
        if not faculty_has_subject(faculty.faculty_id, subject_id):
            return failure("Subject is not allocated to this faculty member.", 403)
        query = query.filter(Assessment.subject_id == subject_id)
    items = query.order_by(Assessment.assessment_date, Assessment.assessment_id).all()
    return success(
        [
            {
                "assessment_id": item.assessment_id,
                "assessment_name": item.assessment_name,
                "assessment_type": item.assessment_type,
                "maximum_marks": float(item.maximum_marks),
                "assessment_date": json_value(item.assessment_date),
                "subject": subject_data(item.subject),
            }
            for item in items
        ]
    )


@faculty_bp.get("/students")
@jwt_required()
@roles_required("faculty")
def students():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    subject_arg = request.args.get("subject_id")
    query = (
        db.session.query(StudentProfile, Subject)
        .join(StudentSubject, StudentProfile.student_id == StudentSubject.student_id)
        .join(Subject, StudentSubject.subject_id == Subject.subject_id)
        .join(FacultySubject, FacultySubject.subject_id == Subject.subject_id)
        .filter(FacultySubject.faculty_id == faculty.faculty_id)
    )
    if subject_arg:
        try:
            subject_id = integer_value(subject_arg, "subject_id", minimum=1)
        except ValidationError as error:
            return failure(str(error), 400)
        if not faculty_has_subject(faculty.faculty_id, subject_id):
            return failure("Subject is not allocated to this faculty member.", 403)
        query = query.filter(Subject.subject_id == subject_id)
    rows = query.distinct().order_by(StudentProfile.register_number).all()
    return success(
        [
            {
                "student_id": student.student_id,
                "register_number": student.register_number,
                "full_name": student.user.full_name,
                "department_id": student.department_id,
                "semester": student.semester,
                "subject": subject_data(subject),
            }
            for student, subject in rows
        ]
    )


@faculty_bp.post("/attendance")
@jwt_required()
@roles_required("faculty")
def record_attendance():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        subject_id = integer_value(body.get("subject_id"), "subject_id", minimum=1)
        session_date = iso_date(body.get("date"), "date")
        hour_number = integer_value(body.get("hour_number"), "hour_number", 1, 24)
        topic = optional_text(body, "topic", 200)
        rows = body.get("records")
        if not isinstance(rows, list) or not 1 <= len(rows) <= 200:
            raise ValidationError("records must contain between 1 and 200 students.")
        if not faculty_has_subject(faculty.faculty_id, subject_id):
            return failure("Subject is not allocated to this faculty member.", 403)
        records = []
        seen = set()
        for item in rows:
            if not isinstance(item, dict):
                raise ValidationError("Each attendance record must be an object.")
            student_id = integer_value(item.get("student_id"), "student_id", minimum=1)
            status = item.get("status")
            if not isinstance(status, str) or status.strip().upper() not in ATTENDANCE_STATUSES:
                raise ValidationError(
                    "status must be PRESENT, ABSENT, LATE, or EXCUSED."
                )
            if student_id in seen:
                raise ValidationError("Each student may appear only once.")
            seen.add(student_id)
            records.append((student_id, status.strip().upper()))
        if not _registered_ids(subject_id, seen):
            return failure("Attendance may only be entered for registered students.", 403)
    except ValidationError as error:
        return failure(str(error), 400)

    session = AttendanceSession(
        subject_id=subject_id,
        faculty_id=faculty.faculty_id,
        session_date=session_date,
        hour_number=hour_number,
        topic=topic,
    )
    db.session.add(session)
    try:
        db.session.flush()
        for student_id, status in records:
            db.session.add(
                AttendanceRecord(
                    session_id=session.session_id,
                    student_id=student_id,
                    status=status,
                )
            )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return failure("Attendance could not be saved due to a conflicting record.", 409)
    return success(
        {"session_id": session.session_id, "records_saved": len(records)},
        "Attendance recorded.",
        201,
    )


@faculty_bp.post("/assessments")
@jwt_required()
@roles_required("faculty")
def create_assessment():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        subject_id = integer_value(body.get("subject_id"), "subject_id", minimum=1)
        name = required_text(body, "assessment_name", 100)
        assessment_type = optional_text(body, "assessment_type", 30)
        maximum_marks = decimal_value(
            body.get("maximum_marks"), "maximum_marks", minimum="0.01", maximum="100000"
        )
        assessment_date = iso_date(
            body.get("assessment_date"), "assessment_date", optional=True
        )
        if not faculty_has_subject(faculty.faculty_id, subject_id):
            return failure("Subject is not allocated to this faculty member.", 403)
    except ValidationError as error:
        return failure(str(error), 400)

    assessment = Assessment(
        subject_id=subject_id,
        assessment_name=name,
        assessment_type=assessment_type,
        maximum_marks=maximum_marks,
        assessment_date=assessment_date,
    )
    db.session.add(assessment)
    db.session.commit()
    return success(
        {
            "assessment_id": assessment.assessment_id,
            "subject_id": subject_id,
            "assessment_name": assessment.assessment_name,
            "maximum_marks": float(assessment.maximum_marks),
        },
        status=201,
    )


@faculty_bp.post("/marks")
@jwt_required()
@roles_required("faculty")
def record_marks():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        assessment_id = integer_value(body.get("assessment_id"), "assessment_id", minimum=1)
        assessment = db.session.get(Assessment, assessment_id)
        if assessment is None:
            return failure("Assessment not found.", 404)
        if not faculty_has_subject(faculty.faculty_id, assessment.subject_id):
            return failure("Assessment subject is not allocated to this faculty member.", 403)
        entries = body.get("marks")
        if not isinstance(entries, list) or not 1 <= len(entries) <= 200:
            raise ValidationError("marks must contain between 1 and 200 students.")
        marks = []
        seen = set()
        for item in entries:
            if not isinstance(item, dict):
                raise ValidationError("Each mark must be an object.")
            student_id = integer_value(item.get("student_id"), "student_id", minimum=1)
            score = decimal_value(
                item.get("marks_obtained"),
                "marks_obtained",
                minimum=0,
                maximum=assessment.maximum_marks,
            )
            remarks = optional_text(item, "remarks", 2000)
            if student_id in seen:
                raise ValidationError("Each student may appear only once.")
            seen.add(student_id)
            marks.append((student_id, score, remarks))
        if not _registered_ids(assessment.subject_id, seen):
            return failure("Marks may only be entered for registered students.", 403)
    except ValidationError as error:
        return failure(str(error), 400)

    for student_id, score, remarks in marks:
        existing = StudentMark.query.filter_by(
            assessment_id=assessment_id, student_id=student_id
        ).first()
        if existing:
            existing.marks_obtained = score
            existing.remarks = remarks
        else:
            db.session.add(
                StudentMark(
                    assessment_id=assessment_id,
                    student_id=student_id,
                    marks_obtained=score,
                    remarks=remarks,
                )
            )
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return failure("Marks could not be saved due to a conflicting record.", 409)
    return success({"marks_saved": len(marks)}, "Marks saved.")


@faculty_bp.get("/queries")
@jwt_required()
@roles_required("faculty")
def queries():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    items = StudentQuery.query.filter_by(
        assigned_faculty_id=faculty.faculty_id
    ).order_by(StudentQuery.created_at.desc()).all()
    return success(
        [
            {
                "query_id": item.query_id,
                "student_id": item.student_id,
                "register_number": item.student.register_number,
                "title": item.title,
                "description": item.description,
                "subject_id": item.subject_id,
                "reply": item.reply,
                "status": item.status,
                "created_at": json_value(item.created_at),
            }
            for item in items
        ]
    )


@faculty_bp.post("/queries/<int:query_id>/reply")
@jwt_required()
@roles_required("faculty")
def reply_to_query(query_id):
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        reply = required_text(body, "reply", 5000)
        status = body.get("status", "ANSWERED")
        if status not in {"ANSWERED", "CLOSED"}:
            raise ValidationError("status must be ANSWERED or CLOSED.")
    except ValidationError as error:
        return failure(str(error), 400)
    item = StudentQuery.query.filter_by(
        query_id=query_id, assigned_faculty_id=faculty.faculty_id
    ).first()
    if item is None:
        return failure("Query not found.", 404)
    item.reply = reply
    item.status = status
    add_notification(
        item.student.user_id,
        "Response to your academic query",
        f"{item.title}: {reply}",
    )
    db.session.commit()
    return success({"query_id": item.query_id, "status": item.status})


@faculty_bp.get("/requests")
@jwt_required()
@roles_required("faculty")
def academic_requests():
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    query = AcademicRequest.query.join(StudentProfile)
    if faculty.department_id is not None:
        query = query.filter(StudentProfile.department_id == faculty.department_id)
    items = query.filter(
        AcademicRequest.current_stage == "FA",
        AcademicRequest.request_status == "PENDING",
    ).order_by(AcademicRequest.created_at).all()
    return success(
        [
            {
                "request_id": item.request_id,
                "student_id": item.student_id,
                "register_number": item.student.register_number,
                "request_type": item.request_type,
                "subject": item.subject,
                "description": item.description,
                "status": item.request_status,
                "created_at": json_value(item.created_at),
            }
            for item in items
        ]
    )


@faculty_bp.post("/requests/<int:request_id>/decision")
@jwt_required()
@roles_required("faculty")
def review_academic_request(request_id):
    faculty = _faculty()
    if faculty is None:
        return failure("Faculty profile not found.", 404)
    try:
        body = json_object(request)
        decision = body.get("decision")
        if not isinstance(decision, str) or decision.upper() not in {"APPROVED", "REJECTED"}:
            raise ValidationError("decision must be APPROVED or REJECTED.")
        comments = optional_text(body, "comments", 2000)
    except ValidationError as error:
        return failure(str(error), 400)

    item = academic_request_for_faculty(request_id, faculty)
    if (
        item is None
        or item.current_stage != "FA"
        or item.request_status != "PENDING"
    ):
        return failure("Pending faculty-stage request not found.", 404)
    decision = decision.upper()
    db.session.add(
        RequestApproval(
            request_id=item.request_id,
            faculty_id=faculty.faculty_id,
            approval_stage="FA",
            decision=decision,
            comments=comments,
        )
    )
    if decision == "APPROVED":
        item.current_stage = "COE"
    else:
        item.request_status = "REJECTED"
    add_notification(
        item.student.user_id,
        "Academic request updated",
        (
            f"Your {item.request_type} request was approved by faculty and is "
            "pending COE review."
            if decision == "APPROVED"
            else f"Your {item.request_type} request was rejected."
        )
        + (f" {comments}" if comments else ""),
    )
    db.session.commit()
    return success(
        {
            "request_id": item.request_id,
            "current_stage": item.current_stage,
            "request_status": item.request_status,
        }
    )
