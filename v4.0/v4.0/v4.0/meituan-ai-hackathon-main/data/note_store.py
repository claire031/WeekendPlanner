import sqlite3
import json
import os
from datetime import datetime
from typing import List, Dict, Any, Optional

_DB_PATH = "data/trips.db"


def _get_conn():
    os.makedirs(os.path.dirname(_DB_PATH), exist_ok=True)
    return sqlite3.connect(_DB_PATH)


def init_db():
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS notes (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT NOT NULL DEFAULT '',
            images TEXT NOT NULL DEFAULT '[]',
            author TEXT NOT NULL DEFAULT '我',
            avatar TEXT NOT NULL DEFAULT '🧑🏻',
            area TEXT NOT NULL DEFAULT '北京',
            badge TEXT NOT NULL DEFAULT '笔记',
            tags TEXT NOT NULL DEFAULT '[]',
            spots TEXT NOT NULL DEFAULT '[]',
            likes INTEGER NOT NULL DEFAULT 0,
            comments INTEGER NOT NULL DEFAULT 0,
            collect INTEGER NOT NULL DEFAULT 0,
            cover_gradient TEXT NOT NULL DEFAULT 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)',
            cover_title TEXT NOT NULL DEFAULT '我的笔记',
            created_at TEXT NOT NULL DEFAULT ''
        )
    """)
    conn.commit()
    conn.close()


def load_all() -> List[Dict[str, Any]]:
    conn = _get_conn()
    cursor = conn.execute("SELECT * FROM notes ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()

    cols = [d[0] for d in cursor.description]
    results = []
    for row in rows:
        item = dict(zip(cols, row))
        for field in ("images", "tags", "spots"):
            try:
                item[field] = json.loads(item.get(field) or "[]")
            except Exception:
                item[field] = []
        results.append(item)
    return results


def save(note: Dict[str, Any]) -> Dict[str, Any]:
    conn = _get_conn()
    note.setdefault("created_at", datetime.utcnow().isoformat() + "Z")
    images_json = json.dumps(note.get("images", []), ensure_ascii=False)
    tags_json = json.dumps(note.get("tags", []), ensure_ascii=False)
    spots_json = json.dumps(note.get("spots", []), ensure_ascii=False)

    conn.execute(
        """
        INSERT OR REPLACE INTO notes (
            id, title, content, images, author, avatar, area, badge,
            tags, spots, likes, comments, collect, cover_gradient, cover_title, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            note["id"],
            note.get("title", ""),
            note.get("content", ""),
            images_json,
            note.get("author", "我"),
            note.get("avatar", "🧑🏻"),
            note.get("area", "北京"),
            note.get("badge", "笔记"),
            tags_json,
            spots_json,
            note.get("likes", 0),
            note.get("comments", 0),
            note.get("collect", 0),
            note.get("cover_gradient", "linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)"),
            note.get("cover_title", "我的笔记"),
            note["created_at"],
        ),
    )
    conn.commit()
    conn.close()
    return note


def delete(note_id: str) -> bool:
    conn = _get_conn()
    cursor = conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    conn.commit()
    conn.close()
    return cursor.rowcount > 0
