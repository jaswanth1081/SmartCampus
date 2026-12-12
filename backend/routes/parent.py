from flask import Blueprint
from flask_jwt_extended import get_jwt_identity, jwt_required

from extensions import db
from models import (
    AcademicRequest,
    Assessment,
    AttendanceRecord,
    AttendanceSession,
    ExamResult,
    Examination,
    Notification,
    ParentProfile,
    ParentStudentLink,
    RequestApproval,
    SemesterMark,
    StudentMark,
    StudentProfile,
    StudentSubject,
    Subject,
    TimetableEntry,
)
from services.academic_service import (
    attendance_data,
    json_value,
    linked_student,
    mark_data,
    result_data,
    student_section_id,
    student_profile_data,
    subject_data,
    timetable_data,
)
from utils.decorators import roles_required
from utils.responses import failure, success


parent_bp = Blueprint("parent", __name__, url_prefix="/api/parent")


@parent_bp.get("/profile")
@jwt_required()
@roles_required("parent")
def profile():
    user_id = int(get_jwt_identity())
    profile = ParentProfile.query.filter_by(user_id=user_id).first()
    links = ParentStudentLink.query.filter_by(parent_user_id=user_id).count()
    return success(
        {
            "parent_id": profile.parent_id if profile else None,
            "user_id": user_id,
            "linked_children": links,
            "occupation": profile.occupation if profile else None,
            "address": profile.address if profile else None,
        }
    )


@parent_bp.get("/children")
@jwt_required()
@roles_required("parent")
def children():
    user_id = int(get_jwt_identity())
    students = (
        StudentProfile.query.join(ParentStudentLink)
        .filter(ParentStudentLink.parent_user_id == user_id)
        .order_by(StudentProfile.student_id)
        .all()
    )
    return success([student_profile_data(student) for student in students])


@parent_bp.get("/child/<int:student_id>/attendance")
@jwt_required()
@roles_required("parent")
def child_attendance(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    rows = (
        db.session.query(AttendanceRecord, AttendanceSession, Subject)
        .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.session_id)
        .join(Subject, AttendanceSession.subject_id == Subject.subject_id)
        .filter(AttendanceRecord.student_id == student.student_id)
        .order_by(AttendanceSession.session_date.desc())
        .all()
    )
    return success(
        [attendance_data(record, session, subject) for record, session, subject in rows]
    )


@parent_bp.get("/child/<int:student_id>/marks")
@jwt_required()
@roles_required("parent")
def child_marks(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    rows = (
        db.session.query(StudentMark, Subject)
        .join(Assessment, StudentMark.assessment_id == Assessment.assessment_id)
        .join(Subject, Assessment.subject_id == Subject.subject_id)
        .filter(StudentMark.student_id == student.student_id)
        .order_by(StudentMark.mark_id)
        .all()
    )
    return success(
        [mark_data(mark, mark.assessment, subject) for mark, subject in rows]
    )


@parent_bp.get("/child/<int:student_id>/semester-marks")
@jwt_required()
@roles_required("parent")
def child_semester_marks(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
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
                "subject": {
                    "subject_id": subject.subject_id,
                    "subject_code": subject.subject_code,
                    "subject_name": subject.subject_name,
                    "semester": subject.semester,
                },
                "semester": mark.semester,
                "academic_year": mark.academic_year,
                "marks_obtained": json_value(mark.marks_obtained),
                "maximum_marks": json_value(mark.maximum_marks),
                "grade": mark.grade,
            }
            for mark, subject in rows
        ]
    )


@parent_bp.get("/child/<int:student_id>/results")
@jwt_required()
@roles_required("parent")
def child_results(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    rows = (
        db.session.query(ExamResult, Examination, Subject)
        .outerjoin(Examination, ExamResult.exam_id == Examination.exam_id)
        .outerjoin(Subject, ExamResult.subject_id == Subject.subject_id)
        .filter(ExamResult.student_id == student.student_id)
        .order_by(Examination.exam_date.desc().nullslast())
        .all()
    )
    return success(
        [result_data(result, exam, subject) for result, exam, subject in rows]
    )


@parent_bp.get("/child/<int:student_id>/performance")
@jwt_required()
@roles_required("parent")
def child_performance(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)

    attendance = AttendanceRecord.query.filter_by(
        student_id=student.student_id
    ).all()
    attended = sum(
        record.status.strip().upper() in {"PRESENT", "LATE"}
        for record in attendance
    )
    internal_marks = StudentMark.query.filter_by(
        student_id=student.student_id
    ).all()
    internal_percentages = [
        float(mark.marks_obtained / mark.assessment.maximum_marks * 100)
        for mark in internal_marks
        if mark.assessment and mark.assessment.maximum_marks
    ]
    semester_marks = SemesterMark.query.filter_by(
        student_id=student.student_id
    ).all()
    semester_percentages = [
        float(mark.marks_obtained / mark.maximum_marks * 100)
        for mark in semester_marks
        if mark.maximum_marks
    ]
    results = ExamResult.query.filter_by(student_id=student.student_id).all()
    return success(
        {
            "student_id": student.student_id,
            "attendance": {
                "sessions_recorded": len(attendance),
                "sessions_attended": attended,
                "attendance_percent": round(attended * 100 / len(attendance), 2)
                if attendance
                else None,
            },
            "internal_average_percent": round(
                sum(internal_percentages) / len(internal_percentages), 2
            )
            if internal_percentages
            else None,
            "semester_average_percent": round(
                sum(semester_percentages) / len(semester_percentages), 2
            )
            if semester_percentages
            else None,
            "examination_results": len(results),
            "passed_examinations": sum(
                (result.result_status or "").strip().upper()
                in {"PASS", "PASSED"}
                for result in results
            ),
        }
    )


@parent_bp.get("/child/<int:student_id>/notifications")
@jwt_required()
@roles_required("parent")
def child_notifications(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    items = (
        Notification.query.filter_by(user_id=student.user_id)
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


@parent_bp.get("/child/<int:student_id>/timetable")
@jwt_required()
@roles_required("parent")
def child_timetable(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    section_id = student_section_id(student)
    entries = (
        TimetableEntry.query.filter_by(section_id=section_id)
        .order_by(TimetableEntry.day_of_week, TimetableEntry.start_time)
        .all()
        if section_id
        else []
    )
    return success([timetable_data(entry) for entry in entries])


@parent_bp.get("/child/<int:student_id>/examinations")
@jwt_required()
@roles_required("parent")
def child_examinations(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    exams = (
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
            for exam in exams
        ]
    )


@parent_bp.get("/child/<int:student_id>/arrears")
@jwt_required()
@roles_required("parent")
def child_arrears(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    rows = (
        db.session.query(ExamResult, Examination, Subject)
        .outerjoin(Examination, ExamResult.exam_id == Examination.exam_id)
        .outerjoin(Subject, ExamResult.subject_id == Subject.subject_id)
        .filter(ExamResult.student_id == student.student_id)
        .order_by(ExamResult.result_id.desc())
        .all()
    )
    return success(
        [
            result_data(result, exam, subject)
            for result, exam, subject in rows
            if (result.result_status or "").strip().upper()
            in {"FAIL", "FAILED", "ARREAR"}
        ]
    )


@parent_bp.get("/child/<int:student_id>/requests")
@jwt_required()
@roles_required("parent")
def child_requests(student_id):
    student = linked_student(int(get_jwt_identity()), student_id)
    if student is None:
        return failure("Linked student not found.", 404)
    items = AcademicRequest.query.filter_by(student_id=student.student_id).order_by(
        AcademicRequest.created_at.desc()
    ).all()
    approvals = {}
    if items:
        history = (
            RequestApproval.query.filter(
                RequestApproval.request_id.in_([item.request_id for item in items])
            )
            .order_by(RequestApproval.decision_date, RequestApproval.approval_id)
            .all()
        )
        for approval in history:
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
