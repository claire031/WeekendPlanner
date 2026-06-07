#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自动seed 10条不同方向的行程到数据库
"""
import requests
import json
import time

BASE = "http://127.0.0.1:8000"

QUERIES = [
    # 家庭亲子 x3
    {"user_input": "带5岁孩子周末去公园玩，想轻松一点，还能吃饭", "scene_hint": "family"},
    {"user_input": "周末带娃去朝阳公园附近，要亲子友好的餐厅和游乐场", "scene_hint": "family"},
    {"user_input": "一家三口周末半日游，想去能放电还能休息的地方", "scene_hint": "family"},
    # 情侣约会 x3
    {"user_input": "今晚想带女朋友去一个有氛围的餐厅，吃完可以散步", "scene_hint": "dating"},
    {"user_input": "周末情侣约会，想看展、吃饭、夜景，节奏慢一点", "scene_hint": "dating"},
    {"user_input": "纪念日约会，想找一家西餐厅，环境好拍照好看", "scene_hint": "dating"},
    # 朋友聚餐 x2
    {"user_input": "今晚朋友聚餐，想吃得热闹一点，最好能续摊", "scene_hint": "social"},
    {"user_input": "周末朋友局，想先吃饭再去喝点东西，推荐一个路线", "scene_hint": "social"},
    # 独自出游 x2
    {"user_input": "一个人周末想出去逛逛，想找个安静的地方喝咖啡看书", "scene_hint": "solo"},
    {"user_input": "想一个人Citywalk半天，能吃饭喝咖啡，不要太累", "scene_hint": "solo"},
]


def plan_and_execute(user_input, scene_hint):
    # 1. 规划
    r1 = requests.post(f"{BASE}/api/plan", json={
        "user_input": user_input,
        "scene_hint": scene_hint,
    }, timeout=30)
    data1 = r1.json()
    if data1.get("state") != "awaiting_confirm" or not data1.get("plans"):
        print(f"  [plan failed] {user_input[:20]}... state={data1.get('state')}")
        return None
    plan = data1["plans"][0]
    plan_id = plan.get("plan_id")
    print(f"  plan ok, plan_id={plan_id}, theme={plan.get('theme', '')[:30]}")

    # 2. 执行
    r2 = requests.post(f"{BASE}/api/execute", json={"plan_id": plan_id}, timeout=30)
    data2 = r2.json()
    if data2.get("state") != "done":
        print(f"  [execute failed] state={data2.get('state')}, msg={data2.get('message', '')}")
        return None
    print(f"  execute ok")

    # 3. 保存行程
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
        print(f"  [save failed] {r3.status_code} {r3.text[:200]}")
        return None


def main():
    print("开始 seed 10条行程...")
    success = 0
    for i, q in enumerate(QUERIES, 1):
        print(f"\n[{i}/10] {q['scene_hint']} | {q['user_input'][:40]}...")
        result = plan_and_execute(q["user_input"], q["scene_hint"])
        if result:
            success += 1
        time.sleep(0.5)

    print(f"\n完成: {success}/{len(QUERIES)} 条成功")
    # 验证
    r = requests.get(f"{BASE}/api/trips", timeout=10)
    trips = r.json().get("trips", [])
    print(f"数据库当前行程数: {len(trips)}")
    for t in trips:
        print(f"  - {t['title'][:40]} ({t['id']})")


if __name__ == "__main__":
    main()
