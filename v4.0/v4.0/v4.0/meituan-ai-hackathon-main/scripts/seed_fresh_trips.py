#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成新的不重复地点行程，替换旧笔记
"""
import requests
import json
import time
import sqlite3

BASE = "http://127.0.0.1:8000"

# 设计明确指定不同地标的 prompt，尽量打散区域
QUERIES = [
    # 亲子 x3（避开颐和园、朝阳公园、万达影城）
    {"user_input": "周末带6岁孩子去北京动物园看大熊猫，中午在动物园附近吃亲子餐，下午去旁边的海洋馆", "scene_hint": "family"},
    {"user_input": "带娃去中国科技馆，玩半天 Interactive 展览，中午吃必胜客或者西贝，下午去奥林匹克森林公园骑车", "scene_hint": "family"},
    {"user_input": "带3岁孩子去朝阳大悦城亲子乐园，中午吃儿童餐，下午在附近商场看儿童剧", "scene_hint": "family"},
    # 情侣 x3（避开798、莫尔顿、国家大剧院）
    {"user_input": "今晚情侣约会，先去什刹海看日落，然后在后海酒吧街附近吃私房菜，晚上沿湖边散步", "scene_hint": "dating"},
    {"user_input": "周末约会，先去故宫角楼拍照，然后去王府井吃日料，晚上去三里屯逛一逛", "scene_hint": "dating"},
    {"user_input": "纪念日想浪漫一点，去南锣鼓巷逛小店，然后吃藏红花西餐，晚上去雍和宫附近安静的咖啡馆", "scene_hint": "dating"},
    # 朋友 x3（避开海底捞、798、博纳影城）
    {"user_input": "今晚朋友聚餐，去簋街吃小龙虾，然后去附近KTV唱歌，最后吃烧烤宵夜", "scene_hint": "social"},
    {"user_input": "周末朋友局，去五道口吃韩餐，然后去酒吧喝酒，最后去网吧开黑", "scene_hint": "social"},
    {"user_input": "朋友来北京玩，带他去前门大街逛老字号，吃全聚德烤鸭，晚上去大栅栏喝茶", "scene_hint": "social"},
    # 独自 x3（避开798、咖啡店三连）
    {"user_input": "一个人周末想去国家图书馆看书，中午吃简餐，下午去紫竹院公园散步", "scene_hint": "solo"},
    {"user_input": "想一个人去香山爬山，早上出发，中午在香山脚下吃农家菜，下午慢慢走下来", "scene_hint": "solo"},
    {"user_input": "一个人下午去北海公园划船，然后去景山公园看日落，晚上吃护国寺小吃", "scene_hint": "solo"},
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
        "id": f"trip-fresh-{int(time.time()*1000)}",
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


def extract_pois(record):
    plan = record.get("plan", {})
    return [n.get("poi", {}).get("name", "") for n in plan.get("timeline", []) if n.get("poi")]


def main():
    # 读取已有地点
    conn = sqlite3.connect("data/trips.db")
    cursor = conn.execute("SELECT plan FROM trips")
    existing = set()
    for row in cursor.fetchall():
        plan = json.loads(row[0]) if row[0] else {}
        for n in plan.get("timeline", []):
            existing.add(n.get("poi", {}).get("name", ""))
    conn.close()

    print(f"已有 {len(existing)} 个不同地点，开始生成新行程...\n")
    results = []
    for q in QUERIES:
        print(f"[{q['scene_hint']}] {q['user_input'][:50]}...")
        rec = plan_and_execute(q["user_input"], q["scene_hint"])
        if rec:
            pois = extract_pois(rec)
            overlap = [p for p in pois if p in existing]
            print(f"  -> ok | theme={rec['title']} | pois={pois} | overlap={overlap}")
            results.append({"record": rec, "pois": pois, "overlap": overlap, "scene": q["scene_hint"]})
            # 加入已存在，防止后续重复
            for p in pois:
                existing.add(p)
        else:
            print(f"  -> failed")
        time.sleep(0.3)

    # 按方向筛选，尽量选 overlap 少的
    best = {}
    for item in results:
        scene = item["scene"]
        if scene not in best or len(item["overlap"]) < len(best[scene]["overlap"]):
            best[scene] = item

    print(f"\n筛选结果（每个方向最佳）:")
    for scene, item in best.items():
        print(f"  [{scene}] {item['record']['title']} | overlap={item['overlap']}")


if __name__ == "__main__":
    main()
