#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
行程数据 SQLite 持久化存储
"""

import json
import sqlite3
from pathlib import Path
from typing import List, Dict, Any, Optional

_DB_PATH = Path(__file__).parent / "trips.db"


def _get_conn():
    """获取数据库连接（启用外键和自动提交）"""
    conn = sqlite3.connect(str(_DB_PATH), check_same_thread=False)
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """初始化数据库表（如果不存在）"""
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS trips (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            plan TEXT NOT NULL,
            exec_result TEXT,
            im_payload TEXT,
            receipts TEXT
        )
    """)
    conn.commit()
    conn.close()


def load_all() -> List[Dict[str, Any]]:
    """加载所有行程，按 timestamp 倒序"""
    conn = _get_conn()
    cursor = conn.execute("SELECT * FROM trips ORDER BY timestamp DESC")
    rows = cursor.fetchall()
    conn.close()

    trips = []
    for row in rows:
        trips.append({
            "id": row[0],
            "title": row[1],
            "timestamp": row[2],
            "plan": json.loads(row[3]) if row[3] else None,
            "exec_result": json.loads(row[4]) if row[4] else None,
            "im_payload": json.loads(row[5]) if row[5] else None,
            "receipts": json.loads(row[6]) if row[6] else [],
        })
    return trips


def save(trip: Dict[str, Any]):
    """保存或覆盖单条行程"""
    conn = _get_conn()
    conn.execute("""
        INSERT INTO trips (id, title, timestamp, plan, exec_result, im_payload, receipts)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            title=excluded.title,
            timestamp=excluded.timestamp,
            plan=excluded.plan,
            exec_result=excluded.exec_result,
            im_payload=excluded.im_payload,
            receipts=excluded.receipts
    """, (
        trip.get("id"),
        trip.get("title", ""),
        trip.get("timestamp", ""),
        json.dumps(trip.get("plan"), ensure_ascii=False),
        json.dumps(trip.get("exec_result"), ensure_ascii=False) if trip.get("exec_result") else None,
        json.dumps(trip.get("im_payload"), ensure_ascii=False) if trip.get("im_payload") else None,
        json.dumps(trip.get("receipts", []), ensure_ascii=False),
    ))
    conn.commit()
    conn.close()


def delete(trip_id: str) -> bool:
    """删除指定行程，返回是否成功"""
    conn = _get_conn()
    cursor = conn.execute("DELETE FROM trips WHERE id = ?", (trip_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0
