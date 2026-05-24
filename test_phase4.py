"""Phase 4 测试脚本：验证 T4 执行器 + T5 发布器"""
import sys
import asyncio
sys.path.insert(0, ".")

from data.loader import load_poi_db
from tools.t1_intent_parser import IntentParser
from tools.t2_recommender import NearbyRecommender
from tools.t4_executor import PlanExecutor
from tools.t5_publisher import PlanPublisher


async def test():
    print("=" * 60)
    print("Phase 4 测试：T4 计划执行 + T5 发布器")
    print("=" * 60)

    poi_db = load_poi_db()
    print(f"已加载 {len(poi_db)} 条 POI\n")

    t1 = IntentParser()
    t2 = NearbyRecommender(poi_db)
    t4 = PlanExecutor()
    t5 = PlanPublisher()

    # 生成一个方案用于测试
    query = "今天下午空的，想带老婆和5岁孩子出去玩几个小时"
    intent = t1.parse(query)
    plans = t2.recommend(intent)
    plan = plans[0]
    print(f"[测试方案] [{plan.theme}]")
    for node in plan.timeline:
        print(f"  {node.start_time}-{node.end_time} | {node.poi.name} ({node.poi.category_l2})")
    print()

    # Test 1: 正常执行（user_confirm=True）
    print("[Test 1] 正常执行（已确认）")
    result = await t4.execute(plan, user_confirm=True)
    print(f"  状态: {result['status']}")
    print(f"  成功 {len(result['receipts'])} 个，失败 {len(result['failures'])} 个")
    for r in result['receipts']:
        print(f"    [成功] {r.action_type} | {r.poi_name} | 订单号:{r.order_no} | 状态:{r.status}")
    for f in result['failures']:
        print(f"    [失败] {f.action_type} | {f.poi_name} | 原因:{f.reason} | 错误码:{f.error_code}")
        if f.fallback_options:
            print(f"      备选: {[opt['option'] for opt in f.fallback_options]}")
    print()

    # Test 2: 未确认拒绝
    print("[Test 2] 未确认拒绝")
    result2 = await t4.execute(plan, user_confirm=False)
    print(f"  状态: {result2['status']} | {result2['message']}")
    print()

    # Test 3: T5 发布卡片
    print("[Test 3] T5 生成分享卡片")
    if result['receipts']:
        payload = t5.publish(plan, result['receipts'], recipient="老婆")
        print(f"  标题: {payload['title']}")
        print(f"  文案: {payload['summary']}")
        print(f"  总价: {payload['total_cost']}元")
        if payload['diff_alert']:
            print(f"  差价: {payload['diff_alert']}")
        if payload['recipient_tips']:
            print(f"  给老婆的提示: {payload['recipient_tips']}")
        print(f"  凭证数: {len(payload['sections'])}")
        for s in payload['sections']:
            qr = f" [二维码:{s['qr_code'][-8:]}]" if s['qr_code'] else ""
            order_sn = s['order_no'][-6:] if s['order_no'] else "无"
            print(f"    {s['time']} | {s['poi_name']} | 订单:{order_sn}{qr}")
    print()

    # Test 4: 局部修改（场景五）
    print("[Test 4] 局部修改：把餐厅换成西贝")
    xibei = next((p for p in poi_db if "西贝" in p.name), None)
    if xibei:
        modify_req = {
            "replace_poi_id": plan.timeline[1].poi.poi_id if len(plan.timeline) > 1 else plan.timeline[0].poi.poi_id,
            "new_poi": xibei,
            "new_start_time": "15:30",
            "new_end_time": "17:30",
        }
        result_modify = await t4.execute(plan, user_confirm=True, partial_modify=modify_req)
        print(f"  状态: {result_modify['status']}")
        print(f"  成功 {len(result_modify['receipts'])} 个，失败 {len(result_modify['failures'])} 个")
        for r in result_modify['receipts']:
            print(f"    [成功] {r.action_type} | {r.poi_name} | 状态:{r.status}")
        for f in result_modify['failures']:
            print(f"    [失败] {f.action_type} | {f.poi_name} | {f.reason}")
    else:
        print("  跳过：数据中无西贝")
    print()

    print("=" * 60)
    print("Phase 4 测试完成")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test())
