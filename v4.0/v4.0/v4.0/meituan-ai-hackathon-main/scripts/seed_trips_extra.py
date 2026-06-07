#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
补充 seed 3条行程（替换之前失败的）
"""
import requests
import json
import time

BASE = "http://127.0.0.1:8000"

EXTRA = [
    {"user_input": "周末想带孩子去动物园，然后吃个亲子餐", "scene_hint": "family"},
    {"user_input": "想带孩子去科技馆，下午再吃甜品", "scene_hint": "family"},
    {"user_input": "一个人想去书店坐一下午，晚上吃个简餐", "scene_hint": "solo"},
]

def plan_and_execute(user_input, scene_hint):
    r1 = requests.post(f"{BASE}/api/plan", json={
        "user_input": user_input,
        "scene_hint": scene_hint,
    }, timeout=30)
    data1 = r1.json()
    if data1.get("state") != "awaiting_confirm" or not data1.get("plans"):
        print(f"  [plan failed] state={data1.get('state')}")
        return None
    plan = data1["plans"][0]
    plan_id = plan.get("plan_id")
    print(f"  plan ok, theme={plan.get('theme', '')[:30]}")

    r2 = requests.post(f"{BASE}/api/execute", json={"plan_id": plan_id}, timeout=30)
    data2 = r2.json()
    if data2.get("state") != "done":
        print(f"  [execute failed] state={data2.get('state')}")
        return None
    print(f"  execute ok")

    record = {
        "id": f"trip-seed-{int(time.time()*1000)}",
        "title": plan.get("theme", "我的行程"),
        "timestamp": data2.get("timestamp") or time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "plan": plan,
        "exec_result": data2,
        "im_payload": data2.get("im_payload"),
        "receipts": data2.get("receipts", []),
    }
    r3 = requests.post(f"{BASE}/api/trips", json=record, timeout=10)
    if r3.status_code == 200:
        print(f"  save ok")
        return record
    else:
        print(f"  [save failed] {r3.status_code}")
        return None

if __name__ == "__main__":
    success = 0
    for q in EXTRA:
        print(f"\n{q['scene_hint']} | {q['user_input'][:40]}...")
        if plan_and_execute(q["user_input"], q["scene_hint"]):
            success += 1
        time.sleep(0.5)
    print(f"\n补充完成: {success}/{len(EXTRA)}")

    r = requests.get(f"{BASE}/api/trips", timeout=10)
    trips = r.json().get("trips", [])
    print(f"数据库当前行程数: {len(trips)}")
