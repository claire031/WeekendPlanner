"""端到端测试：模拟用户从前端到后端的完整交互流程"""
import requests
import json

BASE = "http://localhost:8000"

def main():
    print("=" * 60)
    print("端到端测试：完整用户流程")
    print("=" * 60)

    # Step 1: 健康检查
    print("\n[Step 1] 健康检查")
    r = requests.get(f"{BASE}/health")
    print(f"  {r.json()}")

    # Step 2: 用户输入，生成方案
    print("\n[Step 2] 用户输入 -> 生成方案")
    query = "今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远"
    r = requests.post(f"{BASE}/api/plan", json={"user_input": query})
    state = r.json()
    print(f"  状态: {state['state']}")
    print(f"  方案数: {len(state['plans'])}")
    for i, plan in enumerate(state['plans'], 1):
        print(f"  方案{i}: [{plan['theme']}] 总价{plan['total_cost']}元")
        for node in plan['timeline']:
            print(f"    {node['start_time']}-{node['end_time']} | {node['poi']['name']} ({node['poi']['category_l2']})")
        if plan['red_flags']:
            for flag in plan['red_flags'][:2]:
                print(f"    [预警] {flag}")

    if not state['plans']:
        print("  无方案，测试终止")
        return

    # Step 3: 选择方案并执行
    plan_id = state['plans'][0]['plan_id']
    print(f"\n[Step 3] 选中方案 {plan_id} -> 执行")
    r = requests.post(f"{BASE}/api/execute", json={"plan_id": plan_id})
    result = r.json()
    print(f"  状态: {result['state']}")
    print(f"  消息: {result['message']}")
    print(f"  成功订单: {len(result['receipts'])}")
    for receipt in result['receipts']:
        print(f"    [{receipt['status']}] {receipt['action_type']} | {receipt['poi_name']} | {receipt['order_no']}")
    if result['failures']:
        print(f"  失败: {len(result['failures'])}")
        for f in result['failures']:
            print(f"    [失败] {f['action_type']} | {f['reason']}")

    # Step 4: 分享卡片
    if result.get('im_payload'):
        print(f"\n[Step 4] 分享卡片")
        payload = result['im_payload']
        print(f"  标题: {payload['title']}")
        print(f"  文案: {payload['summary'][:100]}...")
        print(f"  总价: {payload['total_cost']}元")
        if payload.get('recipient_tips'):
            print(f"  提示: {payload['recipient_tips']}")
        print(f"  凭证数: {len(payload['sections'])}")
        for s in payload['sections']:
            print(f"    {s['time']} | {s['poi_name']} | 订单:{s['order_no'][-6:] if s['order_no'] else '无'} | {s['order_status']}")

    # Step 5: 局部修改（场景五）
    if result['state'] == 'done' and result['receipts']:
        print(f"\n[Step 5] 局部修改：把餐厅换成西贝")
        # 先获取西贝的 poi_id（需要 poi_db，这里硬编码 r011）
        modify_req = {
            "plan_id": plan_id,
            "replace_poi_id": result['receipts'][0]['action_type'] == 'reserve_restaurant' and result['receipts'][0].get('poi_id') or state['plans'][0]['timeline'][1]['poi']['poi_id'],
            "new_poi_id": "r011",
            "reason": "老婆说想吃西贝"
        }
        r = requests.post(f"{BASE}/api/modify", json=modify_req)
        modify_result = r.json()
        print(f"  状态: {modify_result['state']}")
        print(f"  消息: {modify_result['message']}")
        if modify_result.get('im_payload'):
            print(f"  变更摘要: {modify_result['im_payload'].get('diff_summary', '无')}")

    print("\n" + "=" * 60)
    print("端到端测试完成")
    print("=" * 60)
    print(f"\n前端地址: http://localhost:5173")
    print(f"后端地址: http://localhost:8000")


if __name__ == "__main__":
    main()
