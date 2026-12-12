from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import (
    AcademicRequest,
    AttendanceSession,
    ExamResult,
    Examination,
    ExaminationAttendance,
    FacultyProfile,
    Notification,
    RequestApproval,
    StudentProfile,
    StudentSubject,
    Subject,
    User,
)
from services.academic_service import (
    add_notification,
    json_value,
    result_data,
    subject_data,
)
from utils.decorators import roles_required
from utils.responses import failure, success
from utils.validation import (
    ValidationError,
    decimal_value,
    integer_value,
    iso_date,
    iso_time,
    json_object,
    optional_text,
    required_text,
)


coe_bp = Blueprint("coe", __name__, url_prefix="/api/coe")
EXAM_ATTENDANCE_STATUSES = {"PRESENT", "ABSENT", "MALPRACTICE", "EXCUSED"}


def _exam_data(exam):
    return {
        "exam_id": exam.exam_id,
        "exam_name": exam.exam_name,
        "exam_type": exam.exam_type,
        "semester": exam.semester,
        "subject": subject_data(exam.subject) if exam.subject else None,
        "exam_date": json_value(exam.exam_date),
        "start_time": json_value(exam.start_time),
        "end_time": json_value(exam.end_time),
        "venue": exam.venue,
    }


@coe_bp.get("/dashboard")
@jwt_required()
@roles_required("coe")
def dashboard():
    return success(
        {
            "examinations": db.session.query(func.count(Examination.exam_id)).scalar(),
            "published_results": db.session.query(func.count(ExamResult.result_id)).scalar(),
            "pending_approvals": AcademicRequest.query.filter(
                AcademicRequest.current_stage == "COE",
                AcademicRequest.request_status == "PENDING",
            ).count(),
            "faculty_count": FacultyProfile.query.count(),
            "attendance_sessions": AttendanceSession.query.count(),
        }
    )


@coe_bp.get("/examinations")
@jwt_required()
@roles_required("coe")
def examinations():
    items = Examination.query.order_by(
        Examination.exam_date, Examination.exam_id
    ).all()
    return success([_exam_data(exam) for exam in items])


@coe_bp.get("/subjects")
@jwt_required()
@roles_required("coe")
def subjects():
    items = Subject.query.order_by(Subject.semester, Subject.subject_code).all()
    return success([subject_data(item) for item in items])


@coe_bp.post("/examinations")
@jwt_required()
@roles_required("coe")
def create_examination():
    try:
        body = json_object(request)
        name = required_text(body, "exam_name", 150)
        exam_type = optional_text(body, "exam_type", 30)
        semester = integer_value(body.get("semester"), "semester", 1, 12)
        subject_id = integer_value(body.get("subject_id"), "subject_id", minimum=1)
        subject = db.session.get(Subject, subject_id)
        if subject is None:
            return failure("Subject not found.", 404)
        exam_date = iso_date(body.get("exam_date"), "exam_date", optional=True)
        start_time = iso_time(body.get("start_time"), "start_time", optional=True)
        end_time = iso_time(body.get("end_time"), "end_time", optional=True)
        if start_time and end_time and end_time <= start_time:
            raise ValidationError("end_time must be later than start_time.")
        venue = optional_text(body, "venue", 100)
    except ValidationError as error:
        return failure(str(error), 400)

    exam = Examination(
        exam_name=name,
        exam_type=exam_type,
        semester=semester,
        subject_id=subject_id,
        exam_date=exam_date,
        start_time=start_time,
        end_time=end_time,
        venue=venue,
    )
    db.session.add(exam)
    db.session.commit()
    return success(_exam_data(exam), "Examination scheduled.", 201)


@coe_bp.get("/examinations/<int:exam_id>/attendance")
@jwt_required()
@roles_required("coe")
def examination_attendance(exam_id):
    exam = db.session.get(Examination, exam_id)
    if exam is None:
        return failure("Examination not found.", 404)
    records = ExaminationAttendance.query.filter_by(exam_id=exam_id).order_by(
        ExaminationAttendance.student_id
    ).all()
    return success(
        [
            {
                "student_id": item.student_id,
                "register_number": item.student.register_number,
                "status": item.status,
                "remarks": item.remarks,
            }
            for item in records
        ]
    )


@coe_bp.get("/examinations/<int:exam_id>/students")
@jwt_required()
@roles_required("coe")
def examination_students(exam_id):
    exam = db.session.get(Examination, exam_id)
    if exam is None:
        return failure("Examination not found.", 404)
    students = (
        db.session.query(StudentProfile, User)
        .join(StudentSubject, StudentSubject.student_id == StudentProfile.student_id)
        .join(User, User.user_id == StudentProfile.user_id)
        .filter(StudentSubject.subject_id == exam.subject_id)
        .distinct()
        .order_by(StudentProfile.register_number)
        .all()
    )
    existing_results = {
        result.student_id: result
        for result in ExamResult.query.filter_by(exam_id=exam_id).all()
    }
    existing_attendance = {
        record.student_id: record
        for record in ExaminationAttendance.query.filter_by(exam_id=exam_id).all()
    }
    return success(
        [
            {
                "student_id": student.student_id,
                "register_number": student.register_number,
                "full_name": user.full_name,
                "marks_obtained": (
                    json_value(existing_results[student.student_id].marks_obtained)
                    if student.student_id in existing_results
                    else None
                ),
                "grade": (
                    existing_results[student.student_id].grade
                    if student.student_id in existing_results
                    else None
                ),
                "result_status": (
                    existing_results[student.student_id].result_status
                    if student.student_id in existing_results
                    else None
                ),
                "attendance_status": (
                    existing_attendance[student.student_id].status
                    if student.student_id in existing_attendance
                    else None
                ),
                "attendance_remarks": (
                    existing_attendance[student.student_id].remarks
                    if student.student_id in existing_attendance
                    else None
                ),
            }
            for student, user in students
        ]
    )


@coe_bp.post("/examinations/<int:exam_id>/attendance")
@jwt_required()
@roles_required("coe")
def record_examination_attendance(exam_id):
    exam = db.session.get(Examination, exam_id)
    if exam is None:
        return failure("Examination not found.", 404)
    try:
        body = json_object(request)
        entries = body.get("records")
        if not isinstance(entries, list) or not 1 <= len(entries) <= 500:
            raise ValidationError("records must contain between 1 and 500 students.")
        records = []
        seen = set()
        for item in entries:
            if not isinstance(item, dict):
                raise ValidationError("Each attendance record must be an object.")
            student_id = integer_value(item.get("student_id"), "student_id", minimum=1)
            status = item.get("status")
            if not isinstance(status, str) or status.upper() not in EXAM_ATTENDANCE_STATUSES:
                raise ValidationError(
                    "status must be PRESENT, ABSENT, MALPRACTICE, or EXCUSED."
                )
            remarks = optional_text(item, "remarks", 250)
            if student_id in seen:
                raise ValidationError("Each student may appear only once.")
            seen.add(student_id)
            records.append((student_id, status.upper(), remarks))
        registered = {
            row[0]
            for row in db.session.query(StudentSubject.student_id)
            .filter(
                StudentSubject.subject_id == exam.subject_id,
                StudentSubject.student_id.in_(seen),
            )
            .distinct()
            .all()
        } if seen else set()
        if registered != seen:
            return failure("Examination attendance may only include registered students.", 403)
    except ValidationError as error:
        return failure(str(error), 400)

    try:
        for student_id, status, remarks in records:
            record = ExaminationAttendance.query.filter_by(
                exam_id=exam_id, student_id=student_id
            ).first()
            if record:
                record.status = status
                record.remarks = remarks
            else:
                db.session.add(
                    ExaminationAttendance(
                        exam_id=exam_id,
                        student_id=student_id,
                        status=status,
                        remarks=remarks,
                    )
                )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return failure("Examination attendance could not be saved.", 409)
    return success({"records_saved": len(records)}, "Examination attendance saved.")


@coe_bp.get("/results")
@jwt_required()
@roles_required("coe")
def results():
    query = (
        db.session.query(ExamResult, Examination, Subject)
        .outerjoin(Examination, ExamResult.exam_id == Examination.exam_id)
        .outerjoin(Subject, ExamResult.subject_id == Subject.subject_id)
    )
    exam_arg = request.args.get("exam_id")
    if exam_arg:
        try:
            query = query.filter(
                ExamResult.exam_id == integer_value(exam_arg, "exam_id", minimum=1)
            )
        except ValidationError as error:
            return failure(str(error), 400)
    rows = query.order_by(ExamResult.result_id.desc()).limit(500).all()
    return success(
        [result_data(result, exam, subject) for result, exam, subject in rows]
    )


@coe_bp.post("/results")
@jwt_required()
@roles_required("coe")
def publish_results():
    try:
        body = json_object(request)
        exam_id = integer_value(body.get("exam_id"), "exam_id", minimum=1)
        exam = db.session.get(Examination, exam_id)
        if exam is None:
            return failure("Examination not found.", 404)
        entries = body.get("results")
        if not isinstance(entries, list) or not 1 <= len(entries) <= 500:
            raise ValidationError("results must contain between 1 and 500 students.")
        results_to_save = []
        seen = set()
        for item in entries:
            if not isinstance(item, dict):
                raise ValidationError("Each result must be an object.")
            student_id = integer_value(item.get("student_id"), "student_id", minimum=1)
            score = decimal_value(
                item.get("marks_obtained"), "marks_obtained", minimum=0, maximum=100
            )
            grade = optional_text(item, "grade", 5)
            status = optional_text(item, "result_status", 20)
            if student_id in seen:
                raise ValidationError("Each student may appear only once.")
            seen.add(student_id)
            results_to_save.append((student_id, score, grade, status))
        registered = {
            row[0]
            for row in db.session.query(StudentSubject.student_id)
            .filter(
                StudentSubject.subject_id == exam.subject_id,
                StudentSubject.student_id.in_(seen),
            )
            .distinct()
            .all()
        } if seen else set()
        if registered != seen:
            return failure("Results may only be published for registered students.", 403)
    except ValidationError as error:
        return failure(str(error), 400)

    try:
        for student_id, score, grade, result_status in results_to_save:
            result = ExamResult.query.filter_by(
                student_id=student_id, exam_id=exam_id
            ).first()
            if result is None:
                result = ExamResult(
                    student_id=student_id,
                    exam_id=exam_id,
                    subject_id=exam.subject_id,
                )
                db.session.add(result)
            result.marks_obtained = score
            result.grade = grade
            result.result_status = result_status or "PUBLISHED"
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return failure("Results could not be saved due to a conflicting record.", 409)
    return success(
        {"results_published": len(results_to_save)},
        "Examination results published.",
    )


@coe_bp.get("/approvals")
@jwt_required()
@roles_required("coe")
def approvals():
    items = AcademicRequest.query.filter_by(
        current_stage="COE", request_status="PENDING"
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
                "created_at": json_value(item.created_at),
            }
            for item in items
        ]
    )


@coe_bp.post("/approvals/<int:request_id>/decision")
@jwt_required()
@roles_required("coe")
def review_approval(request_id):
    try:
        body = json_object(request)
        decision = body.get("decision")
        if not isinstance(decision, str) or decision.upper() not in {"APPROVED", "REJECTED"}:
            raise ValidationError("decision must be APPROVED or REJECTED.")
        comments = optional_text(body, "comments", 2000)
    except ValidationError as error:
        return failure(str(error), 400)
    item = AcademicRequest.query.filter_by(
        request_id=request_id, current_stage="COE", request_status="PENDING"
    ).first()
    if item is None:
        return failure("Pending COE-stage request not found.", 404)
    item.request_status = decision.upper()
    coe_faculty = FacultyProfile.query.filter_by(
        user_id=int(get_jwt_identity())
    ).first()
    db.session.add(
        RequestApproval(
            request_id=item.request_id,
            faculty_id=coe_faculty.faculty_id if coe_faculty else None,
            approval_stage="COE",
            decision=decision.upper(),
            comments=comments,
        )
    )
    add_notification(
        item.student.user_id,
        "Academic request updated",
        f"Your {item.request_type} request was {decision.lower()} at the COE stage."
        + (f" {comments}" if comments else ""),
    )
    db.session.commit()
    return success(
        {"request_id": item.request_id, "request_status": item.request_status}
    )


@coe_bp.get("/faculty-activity")
@jwt_required()
@roles_required("coe")
def faculty_activity():
    items = FacultyProfile.query.order_by(FacultyProfile.faculty_id).all()
    activity = []
    for faculty in items:
        sessions = AttendanceSession.query.filter_by(
            faculty_id=faculty.faculty_id
        ).count()
        subject_ids = [
            item[0]
            for item in db.session.query(FacultySubject.subject_id).filter_by(
                faculty_id=faculty.faculty_id
            ).all()
        ]
        mark_count = 0
        if subject_ids:
            from models import Assessment, StudentMark

            mark_count = (
                db.session.query(func.count(StudentMark.mark_id))
                .join(Assessment, StudentMark.assessment_id == Assessment.assessment_id)
                .filter(Assessment.subject_id.in_(subject_ids))
                .scalar()
            )
        activity.append(
            {
                "faculty_id": faculty.faculty_id,
                "staff_id": faculty.staff_id,
                "full_name": faculty.user.full_name,
                "attendance_sessions_recorded": sessions,
                "student_marks_entered": mark_count,
            }
        )
    return success(activity)


@coe_bp.get("/audit-logs")
@jwt_required()
@roles_required("coe")
def audit_logs():
    items = (
        RequestApproval.query.join(AcademicRequest)
        .order_by(RequestApproval.decision_date.desc(), RequestApproval.approval_id.desc())
        .limit(500)
        .all()
    )
    return success(
        [
            {
                "approval_id": item.approval_id,
                "request_id": item.request_id,
                "student_id": item.request.student_id,
                "register_number": item.request.student.register_number,
                "request_type": item.request.request_type,
                "stage": item.approval_stage,
                "decision": item.decision,
                "comments": item.comments,
                "reviewer": (
                    item.faculty.user.full_name
                    if item.faculty and item.faculty.user
                    else None
                ),
                "decided_at": json_value(item.decision_date),
            }
            for item in items
        ]
    )


@coe_bp.post("/notifications")
@jwt_required()
@roles_required("coe")
def send_exam_notification():
    try:
        body = json_object(request)
        title = required_text(body, "title", 200)
        message = required_text(body, "message", 5000)
        student_ids = body.get("student_ids")
        if not isinstance(student_ids, list) or not 1 <= len(student_ids) <= 500:
            raise ValidationError("student_ids must contain between 1 and 500 students.")
        ids = [integer_value(value, "student_id", minimum=1) for value in student_ids]
        if len(set(ids)) != len(ids):
            raise ValidationError("student_ids must not contain duplicates.")
    except ValidationError as error:
        return failure(str(error), 400)

    students = StudentProfile.query.filter(StudentProfile.student_id.in_(ids)).all()
    if len(students) != len(ids):
        return failure("One or more students do not exist.", 404)
    for student in students:
        add_notification(student.user_id, title, message)
    db.session.commit()
    return success({"notifications_sent": len(students)}, "Notifications sent.", 201)
