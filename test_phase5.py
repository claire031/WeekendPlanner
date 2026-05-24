"""Phase 5 测试脚本：验证状态机调度 + API 层"""
import sys
import asyncio
sys.path.insert(0, ".")

from data.loader import load_poi_db, load_social_db
from agent.planner import PlanningAgent


async def test():
    print("=" * 60)
    print("Phase 5 测试：状态机调度 + Agent 串联")
    print("=" * 60)

    poi_db = load_poi_db()
    social_db = load_social_db()
    agent = PlanningAgent(poi_db=poi_db, social_db=social_db)

    # Test 1: 完整规划链路
    print("\n[Test 1] 完整规划链路")
    query = "今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远"
    print(f"[输入] {query}")

    state1 = await agent.plan(query)
    print(f"[状态] {state1.state}: {state1.message}")
    print(f"[方案数] {len(state1.plans)}")
    for i, plan in enumerate(state1.plans, 1):
        print(f"  方案{i}: [{plan.theme}] 总价{plan.total_cost}元")
        if plan.red_flags:
            for flag in plan.red_flags:
                print(f"    [预警] {flag}")
        for node in plan.timeline:
            print(f"    {node.start_time}-{node.end_time} | {node.poi.name}")

    # Test 2: 确认执行
    print("\n[Test 2] 确认执行")
    selected_plan_id = state1.plans[0].plan_id
    print(f"[选中] plan_id={selected_plan_id}")

    state2 = await agent.confirm_and_execute(selected_plan_id)
    print(f"[状态] {state2.state}: {state2.message}")
    print(f"[成功订单] {len(state2.receipts)} 个")
    for r in state2.receipts:
        print(f"    {r.action_type} | {r.poi_name} | {r.order_no} | {r.status}")
    if state2.failures:
        print(f"[失败] {len(state2.failures)} 个")
        for f in state2.failures:
            print(f"    {f.action_type} | {f.reason}")

    # Test 3: T5 分享卡片
    if state2.im_payload:
        print("\n[Test 3] T5 分享卡片")
        payload = state2.im_payload
        print(f"  标题: {payload.get('title')}")
        print(f"  文案: {payload.get('summary')[:80]}...")
        print(f"  总价: {payload.get('total_cost')}元")
        print(f"  凭证数: {len(payload.get('sections', []))}")

    # Test 4: 局部修改
    print("\n[Test 4] 局部修改（场景五）")
    xibei = next((p for p in poi_db if "西贝" in p.name), None)
    if xibei and state2.selected_plan:
        modify_req = {
            "plan_id": selected_plan_id,
            "replace_poi_id": state2.selected_plan.timeline[1].poi.poi_id,
            "new_poi": xibei,
            "new_start_time": "15:30",
            "new_end_time": "17:00",
            "old_poi_name": state2.selected_plan.timeline[1].poi.name,
            "new_poi_name": xibei.name,
            "reason": "老婆说想吃西贝",
        }
        state3 = await agent.modify_plan(modify_req)
        print(f"[状态] {state3.state}: {state3.message}")
        if state3.im_payload:
            print(f"  新文案: {state3.im_payload.get('summary')[:80]}...")
            print(f"  变更摘要: {state3.im_payload.get('diff_summary')}")
    else:
        print("  跳过：无西贝数据或无选中方案")

    print("\n" + "=" * 60)
    print("Phase 5 测试完成")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test())
