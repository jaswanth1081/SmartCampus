import unittest
from datetime import date, time

from app import create_app
from extensions import db
from models import (
    AcademicRequest,
    Assessment,
    AttendanceRecord,
    AttendanceSession,
    Batch,
    Department,
    ExamResult,
    Examination,
    FacultyProfile,
    FacultySubject,
    ParentProfile,
    ParentStudentLink,
    RequestApproval,
    Section,
    SemesterMark,
    StudentMark,
    StudentPersonalInfo,
    StudentPlacement,
    StudentProfile,
    StudentSubject,
    Subject,
    TimetableEntry,
    User,
)


class BackendApiTests(unittest.TestCase):
    def setUp(self):
        self.activation_otp_messages = []

        def capture_activation_otp(email, code):
            self.activation_otp_messages.append((email, code))

        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "SQLALCHEMY_ENGINE_OPTIONS": {},
                "JWT_SECRET_KEY": "test-secret-key-with-at-least-thirty-two-characters",
                "SECRET_KEY": "test-secret-key-with-at-least-thirty-two-characters",
                "COE_FACULTY_IDS": {"JAHECE", "JASECE"},
                "CORS_ORIGINS": [],
                "STUDENT_ACTIVATION_OTP_ENABLED": True,
                "STUDENT_ACTIVATION_OTP_SENDER": capture_activation_otp,
            }
        )
        self.context = self.app.app_context()
        self.context.push()
        db.create_all()

        self.department = Department(
            department_name="Computer Science",
            department_code="CSE",
        )
        db.session.add(self.department)
        db.session.flush()

        self.student_user = self._user("student-1", "student", "Student One")
        self.other_student_user = self._user(
            "student-2", "student", "Student Two"
        )
        self.parent_user = self._user("parent-1", "parent", "Parent One")
        self.faculty_user = self._user("faculty-1", "faculty", "Faculty One")
        self.coe_user = self._user("coe-login", "faculty", "COE User")
        self.student = StudentProfile(
            user_id=self.student_user.user_id,
            register_number="REG001",
            department_id=self.department.department_id,
            batch_year=2025,
            section="A",
            semester=1,
        )
        self.other_student = StudentProfile(
            user_id=self.other_student_user.user_id,
            register_number="REG002",
            department_id=self.department.department_id,
            batch_year=2025,
            section="A",
            semester=1,
        )
        self.parent_profile = ParentProfile(user_id=self.parent_user.user_id)
        self.faculty = FacultyProfile(
            user_id=self.faculty_user.user_id,
            staff_id="STAFF01",
            department_id=self.department.department_id,
            faculty_role="FACULTY",
        )
        self.coe_faculty = FacultyProfile(
            user_id=self.coe_user.user_id,
            staff_id="JAHECE",
            department_id=self.department.department_id,
            faculty_role="FACULTY",
        )
        db.session.add_all(
            [
                self.student,
                self.other_student,
                self.parent_profile,
                self.faculty,
                self.coe_faculty,
            ]
        )
        db.session.flush()
        db.session.add(
            ParentStudentLink(
                parent_user_id=self.parent_user.user_id,
                student_id=self.student.student_id,
                relationship="Parent",
            )
        )

        self.subject = Subject(
            subject_code="CS101",
            subject_name="Programming",
            department_id=self.department.department_id,
            semester=1,
            credits=3,
            subject_type="THEORY",
        )
        db.session.add(self.subject)
        db.session.flush()
        db.session.add_all(
            [
                StudentSubject(
                    student_id=self.student.student_id,
                    subject_id=self.subject.subject_id,
                    academic_year="2025-2026",
                ),
                StudentSubject(
                    student_id=self.other_student.student_id,
                    subject_id=self.subject.subject_id,
                    academic_year="2025-2026",
                ),
                FacultySubject(
                    faculty_id=self.faculty.faculty_id,
                    subject_id=self.subject.subject_id,
                    academic_year="2025-2026",
                ),
            ]
        )
        self.batch = Batch(
            department_id=self.department.department_id,
            batch_name="2025-2029",
            start_year=2025,
            end_year=2029,
        )
        db.session.add(self.batch)
        db.session.flush()
        self.section = Section(batch_id=self.batch.batch_id, section_code="A")
        db.session.add(self.section)
        db.session.flush()
        self.activation_user = User(
            login_id="master-act-001",
            user_type="student",
            full_name="Activation Test Student",
            email="activation-test@college.example",
            is_active=False,
        )
        self.activation_user.set_password("InactiveMaster123")
        db.session.add(self.activation_user)
        db.session.flush()
        self.activation_student = StudentProfile(
            user_id=self.activation_user.user_id,
            register_number="ACT001",
            department_id=self.department.department_id,
            batch_year=2025,
            section="A",
            semester=1,
        )
        db.session.add(self.activation_student)
        db.session.flush()
        self.dev_test_user = User(
            login_id="PENDING-DEV-TEST-001",
            user_type="student",
            full_name="Fictional Development Student 01",
            email="dev-test-01@example.invalid",
            is_active=False,
        )
        self.dev_test_user.set_password("SyntheticPlaceholder123")
        db.session.add(self.dev_test_user)
        db.session.flush()
        self.dev_test_student = StudentProfile(
            user_id=self.dev_test_user.user_id,
            register_number="DEV-TEST-001",
            department_id=self.department.department_id,
            batch_year=2026,
            section="T",
            semester=1,
        )
        db.session.add(self.dev_test_student)
        db.session.flush()
        db.session.add_all(
            [
                StudentPlacement(
                    student_id=self.student.student_id,
                    batch_id=self.batch.batch_id,
                    section_id=self.section.section_id,
                ),
                TimetableEntry(
                    section_id=self.section.section_id,
                    subject_id=self.subject.subject_id,
                    faculty_id=self.faculty.faculty_id,
                    day_of_week=1,
                    start_time=time(9, 0),
                    end_time=time(10, 0),
                    room="B101",
                ),
                StudentPersonalInfo(
                    student_id=self.activation_student.student_id,
                    date_of_birth=date(2004, 5, 6),
                ),
                StudentPlacement(
                    student_id=self.activation_student.student_id,
                    batch_id=self.batch.batch_id,
                    section_id=self.section.section_id,
                ),
                StudentPersonalInfo(
                    student_id=self.dev_test_student.student_id,
                    date_of_birth=date(2005, 1, 1),
                ),
                StudentPlacement(
                    student_id=self.dev_test_student.student_id,
                    batch_id=self.batch.batch_id,
                    section_id=self.section.section_id,
                ),
            ]
        )
        self.session = AttendanceSession(
            subject_id=self.subject.subject_id,
            faculty_id=self.faculty.faculty_id,
            session_date=date(2025, 9, 1),
            hour_number=1,
        )
        self.assessment = Assessment(
            subject_id=self.subject.subject_id,
            assessment_name="Internal 1",
            assessment_type="INTERNAL",
            maximum_marks=50,
            assessment_date=date(2025, 9, 10),
        )
        self.exam = Examination(
            exam_name="Semester 1",
            exam_type="SEMESTER",
            semester=1,
            subject_id=self.subject.subject_id,
            exam_date=date(2025, 12, 1),
        )
        self.semester_mark = SemesterMark(
            student_id=self.student.student_id,
            subject_id=self.subject.subject_id,
            semester=1,
            academic_year="2025-2026",
            marks_obtained=88,
            maximum_marks=100,
            grade="A",
        )
        db.session.add_all(
            [self.session, self.assessment, self.exam, self.semester_mark]
        )
        db.session.flush()
        db.session.add_all(
            [
                AttendanceRecord(
                    session_id=self.session.session_id,
                    student_id=self.student.student_id,
                    status="PRESENT",
                ),
                StudentMark(
                    assessment_id=self.assessment.assessment_id,
                    student_id=self.student.student_id,
                    marks_obtained=42,
                ),
                ExamResult(
                    student_id=self.student.student_id,
                    subject_id=self.subject.subject_id,
                    exam_id=self.exam.exam_id,
                    marks_obtained=88,
                    grade="A",
                    result_status="PUBLISHED",
                ),
            ]
        )
        db.session.commit()
        self.client = self.app.test_client()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.context.pop()

    @staticmethod
    def _user(login_id, user_type, full_name):
        user = User(
            login_id=login_id,
            user_type=user_type,
            full_name=full_name,
            is_active=True,
        )
        user.set_password("CampusPass123")
        db.session.add(user)
        db.session.flush()
        return user

    def _login(self, login_id, portal=None):
        payload = {"login_id": login_id, "password": "CampusPass123"}
        if portal:
            payload["portal"] = portal
        response = self.client.post("/api/auth/login", json=payload)
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()["data"]["access_token"]

    @staticmethod
    def _headers(token):
        return {"Authorization": f"Bearer {token}"}

    def test_student_authentication_and_academic_records_are_scoped(self):
        token = self._login("student-1", "student")
        headers = self._headers(token)
        self.assertEqual(
            self.client.get("/api/auth/me", headers=headers).get_json()["data"]["role"],
            "student",
        )
        self.assertEqual(
            self.client.get("/api/student/profile", headers=headers).status_code, 200
        )
        self.assertEqual(
            len(self.client.get("/api/student/attendance", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/student/marks", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/student/subjects", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/student/timetable", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/student/results", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/student/semester-marks", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            self.client.get("/api/student/notifications", headers=headers).status_code,
            200,
        )
        self.assertEqual(
            self.client.get("/api/student/arrears", headers=headers).get_json()["data"],
            [],
        )
        directory = self.client.get(
            "/api/student/faculty-directory", headers=headers
        )
        self.assertEqual(directory.status_code, 200, directory.get_json())
        self.assertEqual(directory.get_json()["data"][0]["full_name"], "Faculty One")
        self.assertEqual(
            self.client.get("/api/parent/children", headers=headers).status_code, 403
        )
        self.assertEqual(
            self.client.get(
                "/api/student/faculty-directory",
                headers=self._headers(self._login("parent-1", "parent")),
            ).status_code,
            403,
        )

    def test_student_requests_are_private_audited_and_never_auto_approved(self):
        student_headers = self._headers(self._login("student-1", "student"))
        submitted = self.client.post(
            "/api/student/academic-requests",
            headers=student_headers,
            json={
                "request_type": "MEDICAL",
                "subject": "Missed assessment",
                "description": "Request review of my medical certificate.",
            },
        )
        self.assertEqual(submitted.status_code, 201, submitted.get_json())
        request_id = submitted.get_json()["data"]["request_id"]
        academic_request = db.session.get(AcademicRequest, request_id)
        self.assertEqual(academic_request.current_stage, "FA")
        self.assertEqual(academic_request.request_status, "PENDING")

        faculty_headers = self._headers(self._login("STAFF01", "faculty"))
        reviewed = self.client.post(
            f"/api/faculty/requests/{request_id}/decision",
            headers=faculty_headers,
            json={"decision": "approved", "comments": "Documents checked."},
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.get_json())

        requests = self.client.get(
            "/api/student/academic-requests", headers=student_headers
        )
        self.assertEqual(requests.status_code, 200, requests.get_json())
        item = requests.get_json()["data"][0]
        self.assertEqual(item["current_stage"], "COE")
        self.assertEqual(item["request_status"], "PENDING")
        self.assertEqual(item["history"][0]["stage"], "FA")
        self.assertEqual(item["history"][0]["comments"], "Documents checked.")
        self.assertIsNotNone(item["history"][0]["decided_at"])

        parent_headers = self._headers(self._login("parent-1", "parent"))
        self.assertEqual(
            self.client.get(
                "/api/student/academic-requests", headers=parent_headers
            ).status_code,
            403,
        )

    def test_student_examination_schedule_only_includes_registered_subjects(self):
        unregistered_subject = Subject(
            subject_code="CS202",
            subject_name="Unregistered subject",
            department_id=self.department.department_id,
            semester=1,
        )
        db.session.add(unregistered_subject)
        db.session.flush()
        db.session.add(
            Examination(
                exam_name="Unregistered exam",
                exam_type="SEMESTER",
                semester=1,
                subject_id=unregistered_subject.subject_id,
                exam_date=date(2025, 12, 2),
            )
        )
        db.session.commit()

        headers = self._headers(self._login("student-1", "student"))
        response = self.client.get("/api/student/examinations", headers=headers)
        self.assertEqual(response.status_code, 200, response.get_json())
        data = response.get_json()["data"]
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["exam_id"], self.exam.exam_id)
        self.assertEqual(data[0]["subject"]["subject_id"], self.subject.subject_id)

    def test_student_arrears_only_include_explicit_backend_statuses(self):
        result = ExamResult.query.filter_by(student_id=self.student.student_id).one()
        result.result_status = "FAILED"
        db.session.commit()

        headers = self._headers(self._login("student-1", "student"))
        response = self.client.get("/api/student/arrears", headers=headers)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(response.get_json()["data"]), 1)
        self.assertEqual(response.get_json()["data"][0]["result_status"], "FAILED")

    def test_parent_can_only_access_linked_student_records(self):
        token = self._login("parent-1", "parent")
        headers = self._headers(token)
        self.assertEqual(
            len(self.client.get("/api/parent/children", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            self.client.get(
                f"/api/parent/child/{self.student.student_id}/marks",
                headers=headers,
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.get(
                f"/api/parent/child/{self.other_student.student_id}/attendance",
                headers=headers,
            ).status_code,
            404,
        )
        performance = self.client.get(
            f"/api/parent/child/{self.student.student_id}/performance",
            headers=headers,
        )
        self.assertEqual(performance.status_code, 200, performance.get_json())
        self.assertEqual(
            performance.get_json()["data"]["attendance"]["attendance_percent"], 100
        )
        self.assertEqual(
            len(
                self.client.get(
                    f"/api/parent/child/{self.student.student_id}/results",
                    headers=headers,
                ).get_json()["data"]
            ),
            1,
        )
        self.assertEqual(
            len(
                self.client.get(
                    f"/api/parent/child/{self.student.student_id}/timetable",
                    headers=headers,
                ).get_json()["data"]
            ),
            1,
        )
        self.assertEqual(
            len(
                self.client.get(
                    f"/api/parent/child/{self.student.student_id}/examinations",
                    headers=headers,
                ).get_json()["data"]
            ),
            1,
        )
        request = AcademicRequest(
            student_id=self.student.student_id,
            request_type="LEAVE",
            description="Parent tracking test",
        )
        db.session.add(request)
        db.session.commit()
        self.assertEqual(
            len(
                self.client.get(
                    f"/api/parent/child/{self.student.student_id}/requests",
                    headers=headers,
                ).get_json()["data"]
            ),
            1,
        )
        for endpoint in ("timetable", "examinations", "requests", "arrears"):
            self.assertEqual(
                self.client.get(
                    f"/api/parent/child/{self.other_student.student_id}/{endpoint}",
                    headers=headers,
                ).status_code,
                404,
            )

    def test_faculty_attendance_and_marks_require_allocated_subjects(self):
        token = self._login("STAFF01", "faculty")
        headers = self._headers(token)
        attendance = self.client.post(
            "/api/faculty/attendance",
            headers=headers,
            json={
                "subject_id": self.subject.subject_id,
                "date": "2025-09-02",
                "hour_number": 2,
                "records": [
                    {"student_id": self.student.student_id, "status": "present"}
                ],
            },
        )
        self.assertEqual(attendance.status_code, 201, attendance.get_json())
        mark = self.client.post(
            "/api/faculty/marks",
            headers=headers,
            json={
                "assessment_id": self.assessment.assessment_id,
                "marks": [
                    {"student_id": self.student.student_id, "marks_obtained": 45}
                ],
            },
        )
        self.assertEqual(mark.status_code, 200, mark.get_json())
        unauthorized = self.client.post(
            "/api/faculty/attendance",
            headers=headers,
            json={
                "subject_id": 99999,
                "date": "2025-09-02",
                "hour_number": 2,
                "records": [
                    {"student_id": self.student.student_id, "status": "present"}
                ],
            },
        )
        self.assertEqual(unauthorized.status_code, 403)
        assessments = self.client.get(
            f"/api/faculty/assessments?subject_id={self.subject.subject_id}",
            headers=headers,
        )
        self.assertEqual(assessments.status_code, 200, assessments.get_json())
        self.assertEqual(len(assessments.get_json()["data"]), 1)
        availability = self.client.post(
            "/api/faculty/availability",
            headers=headers,
            json={"availability_status": "available"},
        )
        self.assertEqual(availability.status_code, 200, availability.get_json())
        self.assertEqual(self.faculty.availability_status, "AVAILABLE")
        self.assertEqual(
            self.client.post(
                "/api/faculty/availability",
                headers=headers,
                json={"availability_status": "at-lunch"},
            ).status_code,
            400,
        )

    def test_coe_role_is_derived_from_configured_staff_id_only(self):
        coe_login = self.client.post(
            "/api/auth/login",
            json={
                "staff_id": "JAHECE",
                "password": "CampusPass123",
                "portal": "faculty",
            },
        )
        self.assertEqual(coe_login.status_code, 200, coe_login.get_json())
        self.assertEqual(coe_login.get_json()["data"]["role"], "coe")
        self.assertEqual(coe_login.get_json()["data"]["faculty_role"], "COE")
        coe_token = coe_login.get_json()["data"]["access_token"]
        coe_me = self.client.get(
            "/api/auth/me", headers=self._headers(coe_token)
        )
        self.assertEqual(coe_me.get_json()["data"]["faculty_role"], "COE")
        self.assertEqual(
            self.client.get(
                "/api/coe/dashboard", headers=self._headers(coe_token)
            ).status_code,
            200,
        )
        faculty_token = self._login("STAFF01", "faculty")
        self.assertEqual(
            self.client.get(
                "/api/coe/dashboard", headers=self._headers(faculty_token)
            ).status_code,
            403,
        )
        forged = self.client.post(
            "/api/auth/register",
            json={
                "account_type": "student",
                "login_id": "forged-coe",
                "full_name": "Forged",
                "password": "CampusPass123",
                "register_number": "REG999",
                "role": "coe",
            },
        )
        self.assertEqual(forged.status_code, 400)

    def test_backend_returns_canonical_faculty_dashboard_role(self):
        token = self._login("STAFF01", "faculty")
        self.assertEqual(
            self.client.get(
                "/api/auth/me", headers=self._headers(token)
            ).get_json()["data"]["faculty_role"],
            "Other Faculty",
        )
        expected = {
            "FA": "FA",
            "Batch Coordinator": "Batch Coordinator",
            "HOD": "HOD",
            "FACULTY": "Other Faculty",
            "COE": "Other Faculty",
        }
        for stored_role, expected_role in expected.items():
            self.faculty.faculty_role = stored_role
            db.session.commit()
            login = self.client.post(
                "/api/auth/login",
                json={
                    "staff_id": "STAFF01",
                    "password": "CampusPass123",
                    "portal": "faculty",
                },
            )
            self.assertEqual(login.status_code, 200, login.get_json())
            self.assertEqual(login.get_json()["data"]["role"], "faculty")
            self.assertEqual(
                login.get_json()["data"]["faculty_role"], expected_role
            )
            response = self.client.get(
                "/api/auth/me", headers=self._headers(token)
            )
            self.assertEqual(
                response.get_json()["data"]["faculty_role"], expected_role
            )

    def test_coe_exam_management_results_and_attendance(self):
        token = self._login("JAHECE", "faculty")
        headers = self._headers(token)
        self.assertEqual(
            len(self.client.get("/api/coe/examinations", headers=headers).get_json()["data"]),
            1,
        )
        exam_students = self.client.get(
            f"/api/coe/examinations/{self.exam.exam_id}/students",
            headers=headers,
        )
        self.assertEqual(exam_students.status_code, 200, exam_students.get_json())
        self.assertCountEqual(
            [item["student_id"] for item in exam_students.get_json()["data"]],
            [self.student.student_id, self.other_student.student_id],
        )
        self.assertEqual(
            len(self.client.get("/api/coe/results", headers=headers).get_json()["data"]),
            1,
        )
        self.assertEqual(
            len(self.client.get("/api/coe/subjects", headers=headers).get_json()["data"]),
            1,
        )
        created = self.client.post(
            "/api/coe/examinations",
            headers=headers,
            json={
                "exam_name": "Supplementary",
                "exam_type": "SUPPLEMENTARY",
                "semester": 1,
                "subject_id": self.subject.subject_id,
                "exam_date": "2025-12-10",
                "start_time": "09:00",
                "end_time": "12:00",
            },
        )
        self.assertEqual(created.status_code, 201, created.get_json())
        attendance = self.client.post(
            f"/api/coe/examinations/{self.exam.exam_id}/attendance",
            headers=headers,
            json={
                "records": [
                    {"student_id": self.student.student_id, "status": "present"}
                ]
            },
        )
        self.assertEqual(attendance.status_code, 200, attendance.get_json())
        published = self.client.post(
            "/api/coe/results",
            headers=headers,
            json={
                "exam_id": self.exam.exam_id,
                "results": [
                    {
                        "student_id": self.student.student_id,
                        "marks_obtained": 91,
                        "grade": "A+",
                    }
                ],
            },
        )
        self.assertEqual(published.status_code, 200, published.get_json())

    def test_faculty_and_coe_approval_workflow_is_audited(self):
        academic_request = AcademicRequest(
            student_id=self.student.student_id,
            request_type="TRANSCRIPT",
            description="Request transcript",
        )
        db.session.add(academic_request)
        db.session.commit()
        faculty_headers = self._headers(self._login("STAFF01", "faculty"))
        reviewed = self.client.post(
            f"/api/faculty/requests/{academic_request.request_id}/decision",
            headers=faculty_headers,
            json={"decision": "approved", "comments": "Verified"},
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.get_json())
        self.assertEqual(academic_request.current_stage, "COE")
        self.assertEqual(academic_request.request_status, "PENDING")

        coe_headers = self._headers(self._login("JAHECE", "faculty"))
        decision = self.client.post(
            f"/api/coe/approvals/{academic_request.request_id}/decision",
            headers=coe_headers,
            json={"decision": "approved"},
        )
        self.assertEqual(decision.status_code, 200, decision.get_json())
        self.assertEqual(academic_request.request_status, "APPROVED")
        self.assertEqual(
            RequestApproval.query.filter_by(request_id=academic_request.request_id).count(),
            2,
        )
        audit = self.client.get("/api/coe/audit-logs", headers=coe_headers)
        self.assertEqual(audit.status_code, 200, audit.get_json())
        self.assertEqual(len(audit.get_json()["data"]), 2)

    def test_public_registration_cannot_create_student_accounts(self):
        response = self.client.post(
            "/api/auth/register",
            json={
                "account_type": "student",
                "login_id": "new-student",
                "full_name": "New Student",
                "password": "CampusPass123",
                "register_number": "REG003",
            },
        )
        self.assertEqual(response.status_code, 400, response.get_json())
        self.assertIsNone(User.query.filter_by(login_id="new-student").first())
        self.assertIsNone(
            StudentProfile.query.filter_by(register_number="REG003").first()
        )

    def test_existing_student_login_logout_still_revokes_jwt(self):
        token = self._login("student-1", "student")
        headers = self._headers(token)
        self.assertEqual(
            self.client.post("/api/auth/logout", headers=headers).status_code,
            200,
        )
        self.assertEqual(
            self.client.get("/api/auth/me", headers=headers).status_code,
            401,
        )

    def test_student_activation_verifies_otp_preserves_master_and_allows_login(self):
        inactive_login = self.client.post(
            "/api/auth/login",
            json={
                "login_id": "master-act-001",
                "password": "InactiveMaster123",
                "portal": "student",
            },
        )
        self.assertEqual(inactive_login.status_code, 401)

        verification = self.client.post(
            "/api/auth/student-activation/verify",
            json={
                "register_number": " act001 ",
                "date_of_birth": "2004-05-06",
            },
        )
        self.assertEqual(verification.status_code, 202, verification.get_json())
        self.assertEqual(len(self.activation_otp_messages), 1)
        self.assertTrue(
            verification.get_json()["data"]["email_verification_available"]
        )
        self.assertFalse(verification.get_json()["data"]["development_mode"])
        self.assertEqual(
            self.activation_otp_messages[0][0],
            "activation-test@college.example",
        )
        challenge_id = verification.get_json()["data"]["challenge_id"]
        self.assertNotIn("full_name", verification.get_json()["data"])
        self.assertNotIn("date_of_birth", verification.get_json()["data"])

        incorrect_code = (
            "000000"
            if self.activation_otp_messages[0][1] != "000000"
            else "000001"
        )
        invalid_code = self.client.post(
            "/api/auth/student-activation/confirm",
            json={"challenge_id": challenge_id, "code": incorrect_code},
        )
        self.assertEqual(invalid_code.status_code, 400)
        self.assertEqual(
            invalid_code.get_json()["message"],
            "Unable to verify these details.",
        )

        confirmed = self.client.post(
            "/api/auth/student-activation/confirm",
            json={
                "challenge_id": challenge_id,
                "code": self.activation_otp_messages[0][1],
            },
        )
        self.assertEqual(confirmed.status_code, 200, confirmed.get_json())
        student = confirmed.get_json()["data"]["student"]
        self.assertEqual(student["full_name"], "Activation Test Student")
        self.assertEqual(student["register_number"], "ACT001")
        self.assertEqual(student["department"], "Computer Science")
        self.assertEqual(student["batch"], "2025-2029")
        self.assertEqual(student["semester"], 1)
        self.assertEqual(student["college_email"], "activation-test@college.example")
        self.assertIsNone(student["academic_year"])
        self.assertNotIn("date_of_birth", student)

        password = "ActivatedStudent123"
        mismatch = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": challenge_id,
                "password": password,
                "password_confirmation": "DifferentPassword123",
            },
        )
        self.assertEqual(mismatch.status_code, 400)
        activated = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": challenge_id,
                "password": password,
                "password_confirmation": password,
            },
        )
        self.assertEqual(activated.status_code, 200, activated.get_json())
        self.assertNotIn("access_token", activated.get_json())
        user = db.session.get(User, self.activation_user.user_id)
        self.assertTrue(user.is_active)
        self.assertEqual(user.login_id, "ACT001")
        self.assertTrue(user.check_password(password))
        self.assertNotEqual(user.password_hash, password)
        self.assertEqual(self.activation_student.register_number, "ACT001")
        self.assertEqual(
            self.activation_student.department_id,
            self.department.department_id,
        )
        self.assertEqual(self.activation_student.batch_year, 2025)
        self.assertEqual(self.activation_student.semester, 1)
        self.assertEqual(
            self.activation_student.personal_info.date_of_birth,
            date(2004, 5, 6),
        )
        self.assertEqual(
            StudentProfile.query.filter_by(register_number="ACT001").count(),
            1,
        )

        login = self.client.post(
            "/api/auth/login",
            json={
                "login_id": "ACT001",
                "password": password,
                "portal": "student",
            },
        )
        self.assertEqual(login.status_code, 200, login.get_json())
        self.assertEqual(login.get_json()["data"]["role"], "student")

    def test_development_without_email_allows_only_synthetic_records(self):
        self.app.config["APP_ENV"] = "development"
        self.app.config["STUDENT_ACTIVATION_OTP_ENABLED"] = False
        self.app.config["STUDENT_ACTIVATION_OTP_SENDER"] = None

        invalid_requests = [
            {"register_number": "DEV-TEST-001", "date_of_birth": "2000-01-01"},
            {"register_number": "ACT001", "date_of_birth": "2004-05-06"},
        ]
        invalid_responses = [
            self.client.post(
                "/api/auth/student-activation/verify",
                json=body,
            )
            for body in invalid_requests
        ]
        self.assertEqual(
            [response.status_code for response in invalid_responses],
            [202, 202],
        )
        self.assertEqual(
            [
                response.get_json()["data"]["email_verification_available"]
                for response in invalid_responses
            ],
            [False, False],
        )
        self.assertEqual(
            [
                response.get_json()["data"]["development_mode"]
                for response in invalid_responses
            ],
            [True, True],
        )
        for response in invalid_responses:
            failed = self.client.post(
                "/api/auth/student-activation/confirm",
                json={
                    "challenge_id": response.get_json()["data"]["challenge_id"],
                    "code": "",
                },
            )
            self.assertEqual(failed.status_code, 400)
            self.assertEqual(failed.get_json()["message"], "Unable to verify these details.")

        verification = self.client.post(
            "/api/auth/student-activation/verify",
            json={
                "register_number": "DEV-TEST-001",
                "date_of_birth": "2005-01-01",
            },
        )
        challenge_id = verification.get_json()["data"]["challenge_id"]
        confirmed = self.client.post(
            "/api/auth/student-activation/confirm",
            json={"challenge_id": challenge_id, "code": ""},
        )
        self.assertEqual(confirmed.status_code, 200, confirmed.get_json())
        student = confirmed.get_json()["data"]["student"]
        self.assertEqual(student["full_name"], "Fictional Development Student 01")
        self.assertNotIn("date_of_birth", student)

        replay = self.client.post(
            "/api/auth/student-activation/confirm",
            json={"challenge_id": challenge_id, "code": ""},
        )
        self.assertEqual(replay.status_code, 400)

        password = "SyntheticStudent123"
        activated = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": challenge_id,
                "password": password,
                "password_confirmation": password,
            },
        )
        self.assertEqual(activated.status_code, 200, activated.get_json())
        self.assertTrue(self.dev_test_user.check_password(password))
        login = self.client.post(
            "/api/auth/login",
            json={
                "login_id": "DEV-TEST-001",
                "password": password,
                "portal": "student",
            },
        )
        self.assertEqual(login.status_code, 200, login.get_json())

    def test_activation_does_not_disclose_unknown_wrong_dob_or_duplicate_status(self):
        requests = [
            {"register_number": "ACT001", "date_of_birth": "2000-01-01"},
            {"register_number": "UNKNOWN", "date_of_birth": "2000-01-01"},
        ]
        responses = [
            self.client.post(
                "/api/auth/student-activation/verify",
                json=body,
            )
            for body in requests
        ]
        self.assertEqual([response.status_code for response in responses], [202, 202])
        self.assertEqual(
            [response.get_json()["message"] for response in responses],
            [responses[0].get_json()["message"]] * 2,
        )
        self.assertEqual(
            [set(response.get_json()["data"]) for response in responses],
            [
                {
                    "challenge_id",
                    "email_verification_available",
                    "development_mode",
                },
                {
                    "challenge_id",
                    "email_verification_available",
                    "development_mode",
                },
            ],
        )
        self.assertEqual(self.activation_otp_messages, [])

        for response in responses:
            failed_confirmation = self.client.post(
                "/api/auth/student-activation/confirm",
                json={
                    "challenge_id": response.get_json()["data"]["challenge_id"],
                    "code": "123456",
                },
            )
            self.assertEqual(failed_confirmation.status_code, 400)
            self.assertEqual(
                failed_confirmation.get_json()["message"],
                "Unable to verify these details.",
            )

        unauthorized = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": "not-a-valid-challenge",
                "password": "ActivatedStudent123",
                "password_confirmation": "ActivatedStudent123",
            },
        )
        self.assertEqual(unauthorized.status_code, 400)
        tampered_identity = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": "not-a-valid-challenge",
                "password": "ActivatedStudent123",
                "password_confirmation": "ActivatedStudent123",
                "department_id": self.department.department_id,
            },
        )
        self.assertEqual(tampered_identity.status_code, 400)

    def test_activation_duplicate_is_rejected_and_verification_is_rate_limited(self):
        verification = self.client.post(
            "/api/auth/student-activation/verify",
            json={
                "register_number": "ACT001",
                "date_of_birth": "2004-05-06",
            },
        )
        challenge_id = verification.get_json()["data"]["challenge_id"]
        otp = self.activation_otp_messages[0][1]
        self.client.post(
            "/api/auth/student-activation/confirm",
            json={"challenge_id": challenge_id, "code": otp},
        )
        activated = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": challenge_id,
                "password": "ActivatedStudent123",
                "password_confirmation": "ActivatedStudent123",
            },
        )
        self.assertEqual(activated.status_code, 200)
        duplicate = self.client.post(
            "/api/auth/student-activation/activate",
            json={
                "challenge_id": challenge_id,
                "password": "AnotherStudent123",
                "password_confirmation": "AnotherStudent123",
            },
        )
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(
            StudentProfile.query.filter_by(register_number="ACT001").count(),
            1,
        )

        for _ in range(5):
            limited_attempt = self.client.post(
                "/api/auth/student-activation/verify",
                json={
                    "register_number": "UNKNOWN-LIMIT",
                    "date_of_birth": "2000-01-01",
                },
            )
            self.assertEqual(limited_attempt.status_code, 202)
        rate_limited = self.client.post(
            "/api/auth/student-activation/verify",
            json={
                "register_number": "UNKNOWN-LIMIT",
                "date_of_birth": "2000-01-01",
            },
        )
        self.assertEqual(rate_limited.status_code, 429)

        self.app.config["STUDENT_ACTIVATION_OTP_ENABLED"] = False
        unavailable = self.client.post(
            "/api/auth/student-activation/verify",
            json={
                "register_number": "ACT001",
                "date_of_birth": "2004-05-06",
            },
        )
        self.assertEqual(unavailable.status_code, 503)
        unavailable_confirm = self.client.post(
            "/api/auth/student-activation/confirm",
            json={
                "challenge_id": "expired-challenge",
                "code": "123456",
            },
        )
        self.assertEqual(unavailable_confirm.status_code, 503)

    def test_role_mismatch_does_not_authenticate(self):
        response = self.client.post(
            "/api/auth/login",
            json={
                "login_id": "student-1",
                "password": "CampusPass123",
                "portal": "faculty",
            },
        )
        self.assertEqual(response.status_code, 401)

    def test_student_query_is_routed_to_faculty_and_notifies_parent(self):
        student_headers = self._headers(self._login("student-1", "student"))
        submitted = self.client.post(
            "/api/student/queries",
            headers=student_headers,
            json={
                "subject_id": self.subject.subject_id,
                "title": "Lecture question",
                "description": "Please explain the exercise.",
            },
        )
        self.assertEqual(submitted.status_code, 201, submitted.get_json())
        query_id = submitted.get_json()["data"]["query_id"]

        faculty_headers = self._headers(self._login("STAFF01", "faculty"))
        reply = self.client.post(
            f"/api/faculty/queries/{query_id}/reply",
            headers=faculty_headers,
            json={"reply": "See the notes from class."},
        )
        self.assertEqual(reply.status_code, 200, reply.get_json())

        parent_headers = self._headers(self._login("parent-1", "parent"))
        notifications = self.client.get(
            f"/api/parent/child/{self.student.student_id}/notifications",
            headers=parent_headers,
        )
        self.assertEqual(notifications.status_code, 200, notifications.get_json())
        self.assertEqual(len(notifications.get_json()["data"]), 1)


if __name__ == "__main__":
    unittest.main()
