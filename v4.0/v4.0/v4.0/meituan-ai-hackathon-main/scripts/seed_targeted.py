#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
基于实际POI数据库，精准生成4条不重复地点的行程
"""
import requests
import json
import time
import sqlite3

BASE = "http://127.0.0.1:8000"

# 每组明确指定不同的真实POI，尽量分散区域
QUERIES = [
    {
        "scene": "family",
        "user_input": "周末带4岁孩子去南海子湿地公园看鹿，中午吃西贝莜面村，下午去欢乐星球室内游乐园",
    },
    {
        "scene": "dating",
        "user_input": "情侣约会，先去teamLab无相艺术空间看展，然后吃花厨国贸店，晚上去国家大剧院看戏",
    },
    {
        "scene": "social",
        "user_input": "今晚朋友聚餐，先去什刹海胡同Citywalk，然后吃胡大饭馆簋街总店，最后去纯K工体店唱歌",
    },
    {
        "scene": "solo",
        "user_input": "一个人周末去香山公园爬山，中午吃Wagas中关村店，下午去陶艺时光手工坊做陶瓷",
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
        "id": f"trip-target-{int(time.time()*1000)}",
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


def main():
    results = []
    for q in QUERIES:
        print(f"[{q['scene']}] {q['user_input'][:50]}...")
        rec = plan_and_execute(q["user_input"], q["scene"])
        if rec:
            pois = [n.get("poi", {}).get("name", "") for n in rec["plan"].get("timeline", [])]
            print(f"  -> ok | theme={rec['title']} | pois={pois}")
            results.append({"scene": q["scene"], "record": rec, "pois": pois})
        else:
            print(f"  -> failed")
        time.sleep(0.5)

    print(f"\n成功 {len(results)}/4")
    for r in results:
        print(f"  [{r['scene']}] {r['pois']}")


if __name__ == "__main__":
    main()
