from datetime import date, datetime, time
from decimal import Decimal

from extensions import db
from models import (
    AcademicRequest,
    Assessment,
    AttendanceRecord,
    AttendanceSession,
    Department,
    ExamResult,
    Examination,
    FacultyProfile,
    FacultySubject,
    Notification,
    ParentStudentLink,
    Section,
    StudentMark,
    StudentProfile,
    StudentQuery,
    StudentSubject,
    Subject,
    TimetableEntry,
    User,
)


def json_value(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (date, datetime, time)):
        return value.isoformat()
    return value


def student_profile_data(profile):
    user = profile.user
    department = profile.department
    data = {
        "student_id": profile.student_id,
        "register_number": profile.register_number,
        "user": user.public_dict() if user else None,
        "department": (
            {
                "department_id": department.department_id,
                "department_name": department.department_name,
                "department_code": department.department_code,
            }
            if department
            else None
        ),
        "batch_year": profile.batch_year,
        "section": profile.section,
        "semester": profile.semester,
        "faculty_advisor": None,
    }
    if profile.faculty_advisor and profile.faculty_advisor.user:
        data["faculty_advisor"] = profile.faculty_advisor.user.full_name
    return data


def subject_data(subject):
    return {
        "subject_id": subject.subject_id,
        "subject_code": subject.subject_code,
        "subject_name": subject.subject_name,
        "department_id": subject.department_id,
        "semester": subject.semester,
        "credits": json_value(subject.credits),
        "subject_type": subject.subject_type,
    }


def attendance_data(record, session, subject):
    return {
        "attendance_id": record.attendance_id,
        "session_id": session.session_id,
        "subject": subject_data(subject),
        "date": json_value(session.session_date),
        "hour_number": session.hour_number,
        "topic": session.topic,
        "status": record.status,
    }


def mark_data(mark, assessment, subject):
    return {
        "mark_id": mark.mark_id,
        "assessment_id": assessment.assessment_id,
        "assessment_name": assessment.assessment_name,
        "assessment_type": assessment.assessment_type,
        "subject": subject_data(subject),
        "marks_obtained": json_value(mark.marks_obtained),
        "maximum_marks": json_value(assessment.maximum_marks),
        "assessment_date": json_value(assessment.assessment_date),
        "remarks": mark.remarks,
    }


def result_data(result, examination, subject):
    return {
        "result_id": result.result_id,
        "exam_id": result.exam_id,
        "exam_name": examination.exam_name if examination else None,
        "subject": subject_data(subject) if subject else None,
        "marks_obtained": json_value(result.marks_obtained),
        "grade": result.grade,
        "result_status": result.result_status,
    }


def timetable_data(entry):
    return {
        "timetable_id": entry.timetable_id,
        "day_of_week": entry.day_of_week,
        "start_time": json_value(entry.start_time),
        "end_time": json_value(entry.end_time),
        "room": entry.room,
        "subject": subject_data(entry.subject) if entry.subject else None,
        "faculty": entry.faculty.user.full_name
        if entry.faculty and entry.faculty.user
        else None,
    }


def linked_student(parent_user_id, student_id):
    return (
        StudentProfile.query.join(ParentStudentLink)
        .filter(
            ParentStudentLink.parent_user_id == parent_user_id,
            ParentStudentLink.student_id == student_id,
        )
        .first()
    )


def faculty_profile_for_user(user_id):
    return FacultyProfile.query.filter_by(user_id=user_id).first()


def faculty_has_subject(faculty_id, subject_id):
    return (
        FacultySubject.query.filter_by(
            faculty_id=faculty_id, subject_id=subject_id
        ).first()
        is not None
    )


def registered_student_ids(subject_id, student_ids):
    if not student_ids:
        return set()
    rows = (
        db.session.query(StudentSubject.student_id)
        .filter(
            StudentSubject.subject_id == subject_id,
            StudentSubject.student_id.in_(student_ids),
        )
        .distinct()
        .all()
    )
    return {row[0] for row in rows}


def add_notification(user_id, title, message):
    db.session.add(
        Notification(
            user_id=user_id,
            title=title,
            message=message,
            is_read=False,
        )
    )


def academic_request_for_faculty(request_id, faculty):
    query = (
        AcademicRequest.query.join(StudentProfile)
        .filter(AcademicRequest.request_id == request_id)
    )
    if faculty.department_id is not None:
        query = query.filter(StudentProfile.department_id == faculty.department_id)
    return query.first()


def query_for_faculty(query_id, faculty_id):
    return StudentQuery.query.filter_by(
        query_id=query_id, assigned_faculty_id=faculty_id
    ).first()


def get_assessment(assessment_id):
    assessment = db.session.get(Assessment, assessment_id)
    if assessment is None:
        return None
    return assessment, db.session.get(Subject, assessment.subject_id)


def get_department(department_id):
    return db.session.get(Department, department_id)


def get_user(user_id):
    return db.session.get(User, user_id)


def get_exam_result(result_id):
    return db.session.get(ExamResult, result_id)


def get_examination(exam_id):
    return db.session.get(Examination, exam_id)


def get_timetable_entries(section_id):
    return (
        TimetableEntry.query.filter_by(section_id=section_id)
        .order_by(TimetableEntry.day_of_week, TimetableEntry.start_time)
        .all()
    )


def student_section_id(student):
    if student.placement and student.placement.section_id:
        return student.placement.section_id
    if student.section is None:
        return None
    section = (
        Section.query.join(Section.batch)
        .filter(
            Section.section_code == student.section,
            Section.batch.has(
                department_id=student.department_id,
                start_year=student.batch_year,
            ),
        )
        .first()
    )
    return section.section_id if section else None
