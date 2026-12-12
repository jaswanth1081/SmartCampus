from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from extensions import db
from models import (
    AcademicRequest,
    Assessment,
    AttendanceRecord,
    AttendanceSession,
    ExamResult,
    Examination,
    FacultyProfile,
    Notification,
    RequestApproval,
    SemesterMark,
    StudentMark,
    StudentProfile,
    StudentQuery,
    StudentSubject,
    Subject,
    TimetableEntry,
)
from services.academic_service import (
    attendance_data,
    json_value,
    mark_data,
    student_section_id,
    result_data,
    student_profile_data,
    subject_data,
    timetable_data,
)
from utils.decorators import roles_required
from utils.responses import failure, success
from utils.validation import (
    ValidationError,
    json_object,
    optional_text,
    required_text,
)


student_bp = Blueprint("student", __name__, url_prefix="/api/student")


def _student():
    return StudentProfile.query.filter_by(user_id=int(get_jwt_identity())).first()


@student_bp.get("/profile")
@jwt_required()
@roles_required("student")
def profile():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    personal = student.personal_info
    data = student_profile_data(student)
    data["personal_information"] = (
        {
            "date_of_birth": json_value(personal.date_of_birth),
            "gender": personal.gender,
            "address": personal.address,
            "emergency_contact_name": personal.emergency_contact_name,
            "emergency_contact_phone": personal.emergency_contact_phone,
        }
        if personal
        else None
    )
    return success(data)


@student_bp.get("/attendance")
@jwt_required()
@roles_required("student")
def attendance():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(AttendanceRecord, AttendanceSession, Subject)
        .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.session_id)
        .join(Subject, AttendanceSession.subject_id == Subject.subject_id)
        .filter(AttendanceRecord.student_id == student.student_id)
        .order_by(AttendanceSession.session_date.desc(), AttendanceSession.session_id.desc())
        .all()
    )
    return success(
        [attendance_data(record, session, subject) for record, session, subject in rows]
    )


@student_bp.get("/marks")
@jwt_required()
@roles_required("student")
def marks():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(StudentMark, Assessment, Subject)
        .join(Assessment, StudentMark.assessment_id == Assessment.assessment_id)
        .join(Subject, Assessment.subject_id == Subject.subject_id)
        .filter(StudentMark.student_id == student.student_id)
        .order_by(StudentMark.mark_id)
        .all()
    )
    return success(
        [
            mark_data(mark, assessment, subject)
            for mark, assessment, subject in rows
        ]
    )


@student_bp.get("/subjects")
@jwt_required()
@roles_required("student")
def subjects():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(StudentSubject, Subject)
        .join(Subject, StudentSubject.subject_id == Subject.subject_id)
        .filter(StudentSubject.student_id == student.student_id)
        .order_by(Subject.semester, Subject.subject_code)
        .all()
    )
    return success(
        [
            {
                **subject_data(subject),
                "academic_year": registration.academic_year,
                "registered_at": json_value(registration.registered_at),
            }
            for registration, subject in rows
        ]
    )


@student_bp.get("/timetable")
@jwt_required()
@roles_required("student")
def timetable():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    section_id = student_section_id(student)
    entries = (
        TimetableEntry.query.filter_by(section_id=section_id)
        .order_by(TimetableEntry.day_of_week, TimetableEntry.start_time)
        .all()
        if section_id
        else []
    )
    return success([timetable_data(entry) for entry in entries])


@student_bp.get("/examinations")
@jwt_required()
@roles_required("student")
def examinations():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        Examination.query.join(Subject, Examination.subject_id == Subject.subject_id)
        .join(StudentSubject, StudentSubject.subject_id == Subject.subject_id)
        .filter(StudentSubject.student_id == student.student_id)
        .order_by(Examination.exam_date, Examination.start_time, Examination.exam_id)
        .distinct()
        .all()
    )
    return success(
        [
            {
                "exam_id": exam.exam_id,
                "exam_name": exam.exam_name,
                "exam_type": exam.exam_type,
                "semester": exam.semester,
                "subject": subject_data(exam.subject),
                "exam_date": json_value(exam.exam_date),
                "start_time": json_value(exam.start_time),
                "end_time": json_value(exam.end_time),
                "venue": exam.venue,
            }
            for exam in rows
        ]
    )


@student_bp.get("/arrears")
@jwt_required()
@roles_required("student")
def arrears():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(ExamResult, Examination, Subject)
        .outerjoin(Examination, ExamResult.exam_id == Examination.exam_id)
        .outerjoin(Subject, ExamResult.subject_id == Subject.subject_id)
        .filter(ExamResult.student_id == student.student_id)
        .order_by(ExamResult.result_id.desc())
        .all()
    )
    arrear_rows = [
        result_data(result, exam, subject)
        for result, exam, subject in rows
        if (result.result_status or "").strip().upper()
        in {"FAIL", "FAILED", "ARREAR"}
    ]
    return success(arrear_rows)


@student_bp.get("/faculty-directory")
@jwt_required()
@roles_required("student")
def faculty_directory():
    items = FacultyProfile.query.order_by(FacultyProfile.faculty_id).all()
    return success(
        [
            {
                "full_name": item.user.full_name,
                "faculty_role": item.faculty_role,
                "department": (
                    {
                        "department_name": item.department.department_name,
                        "department_code": item.department.department_code,
                    }
                    if item.department
                    else None
                ),
                "availability_status": item.availability_status,
                "office": {
                    "block": item.block_name,
                    "floor": item.floor_number,
                    "room": item.room_number,
                    "cabin": item.cabin_number,
                },
            }
            for item in items
        ]
    )


@student_bp.get("/results")
@jwt_required()
@roles_required("student")
def results():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(ExamResult, Examination, Subject)
        .outerjoin(Examination, ExamResult.exam_id == Examination.exam_id)
        .outerjoin(Subject, ExamResult.subject_id == Subject.subject_id)
        .filter(ExamResult.student_id == student.student_id)
        .order_by(Examination.exam_date.desc().nullslast(), ExamResult.result_id.desc())
        .all()
    )
    return success(
        [result_data(result, exam, subject) for result, exam, subject in rows]
    )


@student_bp.get("/notifications")
@jwt_required()
@roles_required("student")
def notifications():
    user_id = int(get_jwt_identity())
    items = (
        Notification.query.filter_by(user_id=user_id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return success(
        [
            {
                "notification_id": item.notification_id,
                "title": item.title,
                "message": item.message,
                "is_read": item.is_read,
                "created_at": json_value(item.created_at),
            }
            for item in items
        ]
    )


@student_bp.get("/semester-marks")
@jwt_required()
@roles_required("student")
def semester_marks():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    rows = (
        db.session.query(SemesterMark, Subject)
        .join(Subject, SemesterMark.subject_id == Subject.subject_id)
        .filter(SemesterMark.student_id == student.student_id)
        .order_by(SemesterMark.semester, Subject.subject_code)
        .all()
    )
    return success(
        [
            {
                "semester_mark_id": mark.semester_mark_id,
                "subject": subject_data(subject),
                "semester": mark.semester,
                "academic_year": mark.academic_year,
                "marks_obtained": json_value(mark.marks_obtained),
                "maximum_marks": json_value(mark.maximum_marks),
                "grade": mark.grade,
            }
            for mark, subject in rows
        ]
    )


@student_bp.get("/academic-requests")
@jwt_required()
@roles_required("student")
def academic_requests():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    items = AcademicRequest.query.filter_by(student_id=student.student_id).order_by(
        AcademicRequest.created_at.desc()
    ).all()
    approvals = {}
    if items:
        approval_rows = (
            RequestApproval.query.filter(
                RequestApproval.request_id.in_([item.request_id for item in items])
            )
            .order_by(RequestApproval.decision_date, RequestApproval.approval_id)
            .all()
        )
        for approval in approval_rows:
            approvals.setdefault(approval.request_id, []).append(
                {
                    "stage": approval.approval_stage,
                    "decision": approval.decision,
                    "comments": approval.comments,
                    "decided_at": json_value(approval.decision_date),
                    "reviewer": (
                        approval.faculty.user.full_name
                        if approval.faculty and approval.faculty.user
                        else None
                    ),
                }
            )
    return success(
        [
            {
                "request_id": item.request_id,
                "request_type": item.request_type,
                "subject": item.subject,
                "description": item.description,
                "current_stage": item.current_stage,
                "request_status": item.request_status,
                "created_at": json_value(item.created_at),
                "history": approvals.get(item.request_id, []),
            }
            for item in items
        ]
    )


@student_bp.post("/academic-requests")
@jwt_required()
@roles_required("student")
def submit_academic_request():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    try:
        body = json_object(request)
        request_type = required_text(body, "request_type", 50)
        subject = optional_text(body, "subject", 200)
        description = required_text(body, "description", 5000)
    except ValidationError as error:
        return failure(str(error), 400)

    item = AcademicRequest(
        student_id=student.student_id,
        request_type=request_type,
        subject=subject,
        description=description,
        current_stage="FA",
        request_status="PENDING",
    )
    db.session.add(item)
    db.session.commit()
    return success(
        {
            "request_id": item.request_id,
            "current_stage": item.current_stage,
            "request_status": item.request_status,
            "created_at": json_value(item.created_at),
        },
        "Academic request submitted for faculty review.",
        201,
    )


@student_bp.get("/queries")
@jwt_required()
@roles_required("student")
def queries():
    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    items = StudentQuery.query.filter_by(student_id=student.student_id).order_by(
        StudentQuery.created_at.desc()
    ).all()
    return success(
        [
            {
                "query_id": item.query_id,
                "title": item.title,
                "description": item.description,
                "subject_id": item.subject_id,
                "reply": item.reply,
                "status": item.status,
                "created_at": json_value(item.created_at),
                "updated_at": json_value(item.updated_at),
            }
            for item in items
        ]
    )


@student_bp.post("/queries")
@jwt_required()
@roles_required("student")
def submit_query():
    from flask import request

    from models import FacultySubject
    from utils.validation import (
        ValidationError,
        integer_value,
        json_object,
        required_text,
    )

    student = _student()
    if student is None:
        return failure("Student profile not found.", 404)
    try:
        body = json_object(request)
        subject_id = integer_value(body.get("subject_id"), "subject_id", minimum=1)
        title = required_text(body, "title", 200)
        description = required_text(body, "description", 5000)
    except ValidationError as error:
        return failure(str(error), 400)
    registration = StudentSubject.query.filter_by(
        student_id=student.student_id, subject_id=subject_id
    ).first()
    if registration is None:
        return failure("You are not registered for this subject.", 403)
    allocation = FacultySubject.query.filter_by(subject_id=subject_id).first()
    if allocation is None:
        return failure("No faculty is allocated to this subject.", 409)
    query = StudentQuery(
        student_id=student.student_id,
        subject_id=subject_id,
        assigned_faculty_id=allocation.faculty_id,
        title=title,
        description=description,
    )
    db.session.add(query)
    db.session.commit()
    return success({"query_id": query.query_id, "status": query.status}, status=201)
