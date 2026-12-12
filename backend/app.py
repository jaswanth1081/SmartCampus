import logging
import os

from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

import models
from config import Config
from extensions import db, jwt
from models import TokenBlocklist
from routes import auth_bp, coe_bp, faculty_bp, parent_bp, student_bp
from utils.responses import failure


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)
    if (
        app.config.get("APP_ENV") == "development"
        and app.config["SQLALCHEMY_DATABASE_URI"].startswith("sqlite:///")
    ):
        os.makedirs(app.instance_path, exist_ok=True)
    if not app.testing:
        logging.basicConfig(level=logging.INFO)

    db.init_app(app)
    jwt.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    app.register_blueprint(auth_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(parent_bp)
    app.register_blueprint(faculty_bp)
    app.register_blueprint(coe_bp)

    @jwt.token_in_blocklist_loader
    def token_is_revoked(_jwt_header, jwt_payload):
        return db.session.get(TokenBlocklist, jwt_payload["jti"]) is not None

    @jwt.unauthorized_loader
    def missing_token(message):
        return failure(message, 401)

    @jwt.invalid_token_loader
    def invalid_token(message):
        return failure(message, 401)

    @jwt.expired_token_loader
    def expired_token(_jwt_header, _jwt_payload):
        return failure("Access token has expired.", 401)

    @jwt.revoked_token_loader
    def revoked_token(_jwt_header, _jwt_payload):
        return failure("Access token has been revoked.", 401)

    @app.get("/")
    def home():
        return jsonify(
            {
                "project": "Smart Campus",
                "status": "running",
                "message": "Welcome to Smart Campus.",
            }
        )

    @app.get("/health")
    def health():
        try:
            db.session.execute(text("SELECT 1"))
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("Database health check failed.")
            return (
                jsonify(
                    {
                        "status": "error",
                        "database": "disconnected",
                        "message": "Could not connect to PostgreSQL.",
                    }
                ),
                503,
            )
        return jsonify(
            {
                "status": "healthy",
                "database": "connected",
                "database_name": db.session.execute(
                    text("SELECT current_database()")
                ).scalar(),
            }
        )

    @app.get("/api/database")
    def database_info():
        try:
            database_name, version = db.session.execute(
                text("SELECT current_database(), version()")
            ).one()
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("Database information query failed.")
            return jsonify({"status": "error", "message": "Database query failed."}), 503
        return jsonify(
            {
                "status": "success",
                "database": database_name,
                "postgresql_version": version,
            }
        )

    @app.cli.command("init-db")
    def init_db():
        """Create missing tables only; never alters or drops existing tables."""
        db.create_all()
        print("Created missing tables. Existing tables and rows were not changed.")

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"status": "error", "message": "API endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({"status": "error", "message": "Method not allowed."}), 405

    @app.errorhandler(413)
    def payload_too_large(_error):
        return jsonify({"status": "error", "message": "Request body is too large."}), 413

    @app.errorhandler(500)
    def internal_error(_error):
        db.session.rollback()
        app.logger.exception("Unhandled request error.")
        return jsonify({"status": "error", "message": "Internal server error."}), 500

    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=app.config["DEBUG"],
    )
