import os
import secrets
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import or_

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if os.getenv("SMARTCAMPUS_ENV", "").strip().lower() != "development":
    raise SystemExit(
        "Refusing to seed students unless SMARTCAMPUS_ENV=development."
    )

from app import create_app
from extensions import db
from models import (
    Batch,
    Department,
    Section,
    StudentPersonalInfo,
    StudentPlacement,
    StudentProfile,
    User,
)


DEPARTMENT_CODE = "DEVTEST"
DEPARTMENT_NAME = "Fictional Development Test Department"
BATCH_NAME = "DEV-TEST-2026-2030"
SECTION_CODE = "T"
STUDENT_COUNT = 10


def _expected_student(index):
    suffix = f"{index:03d}"
    return {
        "login_id": f"PENDING-DEV-TEST-{suffix}",
        "register_number": f"DEV-TEST-{suffix}",
        "full_name": f"Fictional Development Student {index:02d}",
        "email": f"dev-test-{index:02d}@example.invalid",
        "date_of_birth": date(2005, 1, 1) + timedelta(days=index - 1),
    }


def _department():
    department = Department.query.filter_by(
        department_code=DEPARTMENT_CODE
    ).first()
    if department is not None:
        if department.department_name != DEPARTMENT_NAME:
            raise RuntimeError("The development department code is already in use.")
        return department

    department = Department(
        department_code=DEPARTMENT_CODE,
        department_name=DEPARTMENT_NAME,
    )
    db.session.add(department)
    db.session.flush()
    return department


def _batch(department):
    batch = Batch.query.filter_by(
        department_id=department.department_id,
        start_year=2026,
        end_year=2030,
    ).first()
    if batch is not None:
        if batch.batch_name != BATCH_NAME:
            raise RuntimeError("The development batch years are already in use.")
        return batch

    batch = Batch(
        department_id=department.department_id,
        batch_name=BATCH_NAME,
        start_year=2026,
        end_year=2030,
    )
    db.session.add(batch)
    db.session.flush()
    return batch


def _section(batch):
    section = Section.query.filter_by(
        batch_id=batch.batch_id,
        section_code=SECTION_CODE,
    ).first()
    if section is not None:
        return section

    section = Section(batch_id=batch.batch_id, section_code=SECTION_CODE)
    db.session.add(section)
    db.session.flush()
    return section


def _is_expected_existing(profile, expected, department, batch, section):
    if profile is None or profile.user is None:
        return False
    user = profile.user
    placement = profile.placement
    return (
        user.user_type == "student"
        and user.login_id
        in {expected["login_id"], expected["register_number"]}
        and user.full_name == expected["full_name"]
        and user.email == expected["email"]
        and profile.department_id == department.department_id
        and profile.batch_year == 2026
        and profile.section == SECTION_CODE
        and profile.semester == 1
        and profile.personal_info is not None
        and profile.personal_info.date_of_birth == expected["date_of_birth"]
        and placement is not None
        and placement.batch_id == batch.batch_id
        and placement.section_id == section.section_id
    )


def seed_students():
    app = create_app()
    if app.config.get("APP_ENV") != "development":
        raise SystemExit("Refusing to seed outside development mode.")

    with app.app_context():
        if db.engine.dialect.name != "sqlite":
            raise SystemExit(
                "Synthetic records are restricted to the isolated development SQLite database."
            )
        os.makedirs(app.instance_path, exist_ok=True)
        db.create_all()

        created = []
        already_present = []
        try:
            department = _department()
            batch = _batch(department)
            section = _section(batch)

            for index in range(1, STUDENT_COUNT + 1):
                expected = _expected_student(index)
                profile = StudentProfile.query.filter_by(
                    register_number=expected["register_number"]
                ).first()
                if profile is not None:
                    if not _is_expected_existing(
                        profile,
                        expected,
                        department,
                        batch,
                        section,
                    ):
                        raise RuntimeError(
                            "A seeded register number conflicts with a non-test record."
                        )
                    already_present.append(expected)
                    continue

                conflicting_user = User.query.filter(
                    or_(
                        User.login_id.in_(
                            [expected["login_id"], expected["register_number"]]
                        ),
                        User.email == expected["email"],
                    )
                ).first()
                if conflicting_user is not None:
                    raise RuntimeError(
                        "A seeded account identifier conflicts with an existing user."
                    )

                user = User(
                    login_id=expected["login_id"],
                    user_type="student",
                    full_name=expected["full_name"],
                    email=expected["email"],
                    is_active=False,
                )
                user.set_password(secrets.token_urlsafe(32))
                db.session.add(user)
                db.session.flush()

                profile = StudentProfile(
                    user_id=user.user_id,
                    register_number=expected["register_number"],
                    department_id=department.department_id,
                    batch_year=2026,
                    section=SECTION_CODE,
                    semester=1,
                )
                db.session.add(profile)
                db.session.flush()
                db.session.add_all(
                    [
                        StudentPersonalInfo(
                            student_id=profile.student_id,
                            date_of_birth=expected["date_of_birth"],
                        ),
                        StudentPlacement(
                            student_id=profile.student_id,
                            batch_id=batch.batch_id,
                            section_id=section.section_id,
                        ),
                    ]
                )
                created.append(expected)

            db.session.commit()
        except Exception:
            db.session.rollback()
            raise

        print(
            "Development-only fictional students: "
            f"created={len(created)}, already_present={len(already_present)}"
        )
        print("Register number | fictional DOB")
        for expected in created + already_present:
            print(
                f"{expected['register_number']} | "
                f"{expected['date_of_birth'].isoformat()}"
            )
        print("No passwords were generated for login or displayed.")


if __name__ == "__main__":
    try:
        seed_students()
    except (RuntimeError, ValueError) as error:
        print(f"Seed failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error
