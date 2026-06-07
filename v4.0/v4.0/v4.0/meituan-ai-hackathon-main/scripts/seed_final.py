#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
最后一轮：用低频POI组合，避开所有高频地点
"""
import requests
import json
import time

BASE = "http://127.0.0.1:8000"

QUERIES = [
    {
        "scene": "family",
        "user_input": "带娃去朝阳公园野餐，中午吃西贝莜面村中关村店，下午去猫的天空之城猫咖逗猫",
    },
    {
        "scene": "dating",
        "user_input": "情侣约会，先去故宫陶瓷馆看展，中午吃四季民福烤鸭店故宫店，晚上逛前门大街大栅栏",
    },
    {
        "scene": "social",
        "user_input": "朋友局，先去X先生密室逃脱三里屯店玩密室，然后去很久以前羊肉串簋街店吃烧烤，最后去纯K工体店唱歌",
    },
    {
        "scene": "solo",
        "user_input": "一个人去首钢园工业遗址漫步拍照，中午吃Blue Frog蓝蛙中关村店，下午去推理大师剧本杀玩本",
    },
]


def plan_and_execute(user_input, scene_hint):
    r1 = requests.post(f"{BASE}/api/plan", json={
        "user_input": user_input,
        "scene_hint": scene_hint,
    }, timeout=30)
    data1 = r1.json()
    if data1.get("state") != "awaiting_confirm" or not data1.get("plans"):
        return None
    plan = data1["plans"][0]
    plan_id = plan.get("plan_id")

    r2 = requests.post(f"{BASE}/api/execute", json={"plan_id": plan_id}, timeout=30)
    data2 = r2.json()
    if data2.get("state") != "done":
        return None

    record = {
        "id": f"trip-final-{int(time.time()*1000)}",
        "title": plan.get("theme", "我的行程"),
        "timestamp": data2.get("timestamp") or time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "plan": plan,
        "exec_result": data2,
        "im_payload": data2.get("im_payload"),
        "receipts": data2.get("receipts", []),
    }
    r3 = requests.post(f"{BASE}/api/trips", json=record, timeout=10)
    if r3.status_code == 200:
        return record
    return None


if __name__ == "__main__":
    for q in QUERIES:
        print(f"[{q['scene']}] {q['user_input'][:50]}...")
        rec = plan_and_execute(q["user_input"], q["scene"])
        if rec:
            pois = [n.get("poi", {}).get("name", "") for n in rec["plan"].get("timeline", [])]
            print(f"  -> ok | {rec['title']} | {pois}")
        else:
            print(f"  -> failed")
        time.sleep(0.3)
