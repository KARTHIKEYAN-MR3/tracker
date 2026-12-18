#!/usr/bin/env python3
"""
Local SQLite database + static HTTP server for Python Mastery – JARVIS Tracker.
Uses only Python standard library (http.server, sqlite3, json, pathlib).
"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sqlite3
import sys

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "jarvis_tracker.db"
HOST = os.environ.get("JARVIS_HOST", "127.0.0.1")
PORT = int(os.environ.get("JARVIS_PORT", "8765"))


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS topics_state (
                topic_id INTEGER PRIMARY KEY,
                completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                priority TEXT NOT NULL DEFAULT 'Medium',
                due_date TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS personal_tasks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                priority TEXT NOT NULL DEFAULT 'Medium',
                due_date TEXT NOT NULL DEFAULT '',
                level INTEGER NOT NULL DEFAULT 1,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS planner_blocks (
                id TEXT PRIMARY KEY,
                date_key TEXT NOT NULL,
                time TEXT NOT NULL,
                text TEXT NOT NULL,
                duration INTEGER NOT NULL DEFAULT 45,
                done INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS study_logs (
                date_key TEXT PRIMARY KEY,
                minutes INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS app_meta (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL
            );
            """
        )


def read_state_from_db() -> dict:
    with get_connection() as conn:
        meta_rows = {
            row["key"]: json.loads(row["value_json"])
            for row in conn.execute("SELECT key, value_json FROM app_meta").fetchall()
        }

        if not meta_rows.get("initialized"):
            return {"initialized": False}

        topics = {}
        for row in conn.execute(
            "SELECT topic_id, completed, completed_at, priority, due_date, notes FROM topics_state"
        ).fetchall():
            topics[str(row["topic_id"])] = {
                "completed": bool(row["completed"]),
                "completedAt": row["completed_at"],
                "priority": row["priority"],
                "dueDate": row["due_date"],
                "notes": row["notes"],
            }

        personal_tasks = [
            {
                "id": row["id"],
                "title": row["title"],
                "completed": bool(row["completed"]),
                "priority": row["priority"],
                "dueDate": row["due_date"],
                "level": row["level"],
                "notes": row["notes"],
                "createdAt": row["created_at"],
            }
            for row in conn.execute(
                "SELECT id, title, completed, priority, due_date, level, notes, created_at FROM personal_tasks ORDER BY rowid ASC"
            ).fetchall()
        ]

        planner_by_date = {}
        for row in conn.execute(
            "SELECT id, date_key, time, text, duration, done FROM planner_blocks ORDER BY date_key ASC, time ASC"
        ).fetchall():
            planner_by_date.setdefault(row["date_key"], []).append(
                {
                    "id": row["id"],
                    "time": row["time"],
                    "text": row["text"],
                    "duration": row["duration"],
                    "done": bool(row["done"]),
                }
            )

        study_log_by_date = {
            row["date_key"]: row["minutes"]
            for row in conn.execute("SELECT date_key, minutes FROM study_logs").fetchall()
        }

        return {
            "initialized": True,
            "data": {
                "version": 1,
                "topics": topics,
                "personalTasks": personal_tasks,
                "plannerByDate": planner_by_date,
                "studyLogByDate": study_log_by_date,
                "sessionsCompleted": meta_rows.get("sessionsCompleted", 0),
                "streak": meta_rows.get(
                    "streak",
                    {"current": 0, "best": 0, "lastActiveDate": None, "activeDates": []},
                ),
                "motivationIndex": meta_rows.get("motivationIndex", 0),
            },
        }


def write_state_to_db(payload: dict) -> None:
    topics = payload.get("topics") or {}
    personal_tasks = payload.get("personalTasks") or []
    planner_by_date = payload.get("plannerByDate") or {}
    study_log_by_date = payload.get("studyLogByDate") or {}

    with get_connection() as conn:
        conn.execute("DELETE FROM topics_state")
        for topic_id, meta in topics.items():
            conn.execute(
                """
                INSERT INTO topics_state (topic_id, completed, completed_at, priority, due_date, notes)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    int(topic_id),
                    1 if meta.get("completed") else 0,
                    meta.get("completedAt"),
                    str(meta.get("priority") or "Medium"),
                    str(meta.get("dueDate") or ""),
                    str(meta.get("notes") or ""),
                ),
            )

        conn.execute("DELETE FROM personal_tasks")
        for task in personal_tasks:
            conn.execute(
                """
                INSERT INTO personal_tasks (id, title, completed, priority, due_date, level, notes, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(task.get("id")),
                    str(task.get("title") or "").strip(),
                    1 if task.get("completed") else 0,
                    str(task.get("priority") or "Medium"),
                    str(task.get("dueDate") or ""),
                    int(task.get("level") or 1),
                    str(task.get("notes") or ""),
                    str(task.get("createdAt") or ""),
                ),
            )

        conn.execute("DELETE FROM planner_blocks")
        for date_key, items in planner_by_date.items():
            if not isinstance(items, list):
                continue
            for item in items:
                conn.execute(
                    """
                    INSERT INTO planner_blocks (id, date_key, time, text, duration, done)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(item.get("id")),
                        str(date_key),
                        str(item.get("time") or "19:00"),
                        str(item.get("text") or "").strip(),
                        int(item.get("duration") or 45),
                        1 if item.get("done") else 0,
                    ),
                )

        conn.execute("DELETE FROM study_logs")
        for date_key, minutes in study_log_by_date.items():
            conn.execute(
                "INSERT INTO study_logs (date_key, minutes) VALUES (?, ?)",
                (str(date_key), int(minutes or 0)),
            )

        meta_entries = {
            "initialized": True,
            "sessionsCompleted": int(payload.get("sessionsCompleted") or 0),
            "streak": payload.get("streak")
            or {"current": 0, "best": 0, "lastActiveDate": None, "activeDates": []},
            "motivationIndex": int(payload.get("motivationIndex") or 0),
        }
        for key, value in meta_entries.items():
            conn.execute(
                """
                INSERT INTO app_meta (key, value_json) VALUES (?, ?)
                ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
                """,
                (key, json.dumps(value)),
            )


def reset_db() -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM topics_state")
        conn.execute("DELETE FROM personal_tasks")
        conn.execute("DELETE FROM planner_blocks")
        conn.execute("DELETE FROM study_logs")
        conn.execute("DELETE FROM app_meta")
        conn.execute(
            "INSERT INTO app_meta (key, value_json) VALUES (?, ?)",
            ("initialized", json.dumps(True)),
        )


class TrackerRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, PUT, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def _send_json(self, status: int, body: dict) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.end_headers()

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/health":
            self._send_json(200, {"ok": True, "engine": "sqlite", "db": DB_PATH.name})
            return
        if path == "/api/state":
            self._send_json(200, read_state_from_db())
            return
        super().do_GET()

    def do_PUT(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/state":
            try:
                payload = self._read_json_body()
                if not isinstance(payload, dict):
                    self._send_json(400, {"error": "Invalid JSON object"})
                    return
                write_state_to_db(payload)
                self._send_json(200, {"ok": True})
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/reset":
            reset_db()
            self._send_json(200, {"ok": True})
            return
        self._send_json(404, {"error": "Not found"})

    def log_message(self, format: str, *args) -> None:
        # Keep console output clean; log only errors if needed
        if args and str(args[1]).startswith(("4", "5")):
            super().log_message(format, *args)


def main() -> None:
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), TrackerRequestHandler)
    print(f"JARVIS Tracker running at http://{HOST}:{PORT} (SQLite DB: {DB_PATH})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    sys.exit(main() or 0)
