"""Phase 2 测试脚本：验证 T1 -> T2 串联"""
import sys
sys.path.insert(0, ".")

from data.loader import load_poi_db
from tools.t1_intent_parser import IntentParser
from tools.t2_recommender import NearbyRecommender


def test():
    print("=" * 60)
    print("Phase 2 测试：T1 意图解析 + T2 推荐引擎")
    print("=" * 60)

    # 加载数据
    poi_db = load_poi_db()
    print(f"\n已加载 {len(poi_db)} 条 POI 数据\n")

    t1 = IntentParser()
    t2 = NearbyRecommender(poi_db)

    # 测试用例 1：家庭亲子线
    query1 = "今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远，帮我安排一下"
    print(f"\n[Test 1] 输入: {query1}")
    intent1 = t1.parse(query1)
    print(f"  scene={intent1.scene}, duration={intent1.duration_minutes}min, radius={intent1.radius_km}km")
    print(f"  weights={intent1.weights}")
    print(f"  constraints={intent1.constraints}")
    plans1 = t2.recommend(intent1)
    print(f"  输出 {len(plans1)} 套方案:")
    for i, plan in enumerate(plans1, 1):
        print(f"    方案{i}: [{plan.theme}] 总价{plan.total_cost}元 距离{plan.travel_distance}km")
        for node in plan.timeline:
            print(f"      {node.start_time}-{node.end_time} | {node.poi.name} ({node.poi.category_l2}, {node.poi.function_tag}, {node.poi.vibe_tag}) {node.poi.avg_price}元")

    # 测试用例 2：朋友社交线
    query2 = "4个朋友下午想出去玩，需要拍照好看、适合聊天的地方，不要太远"
    print(f"\n[Test 2] 输入: {query2}")
    intent2 = t1.parse(query2)
    print(f"  scene={intent2.scene}, duration={intent2.duration_minutes}min, radius={intent2.radius_km}km")
    plans2 = t2.recommend(intent2)
    print(f"  输出 {len(plans2)} 套方案:")
    for i, plan in enumerate(plans2, 1):
        print(f"    方案{i}: [{plan.theme}] 总价{plan.total_cost}元")
        for node in plan.timeline:
            print(f"      {node.start_time}-{node.end_time} | {node.poi.name} ({node.poi.category_l2}, {node.poi.vibe_tag})")

    # 测试用例 3：情侣约会线（扩展）
    query3 = "和女朋友约会，下午到晚上，要有仪式感，拍照好看"
    print(f"\n[Test 3] 输入: {query3}")
    intent3 = t1.parse(query3)
    print(f"  scene={intent3.scene}, duration={intent3.duration_minutes}min")
    plans3 = t2.recommend(intent3)
    print(f"  输出 {len(plans3)} 套方案:")
    for i, plan in enumerate(plans3, 1):
        print(f"    方案{i}: [{plan.theme}] 总价{plan.total_cost}元")
        for node in plan.timeline:
            print(f"      {node.start_time}-{node.end_time} | {node.poi.name}")

    # 测试用例 4：带父母长辈线（扩展，数据兜底）
    query4 = "带爸妈出去吃饭，口味清淡一点，少走一点路"
    print(f"\n[Test 4] 输入: {query4}")
    intent4 = t1.parse(query4)
    print(f"  scene={intent4.scene}, duration={intent4.duration_minutes}min")
    plans4 = t2.recommend(intent4)
    print(f"  输出 {len(plans4)} 套方案:")
    for i, plan in enumerate(plans4, 1):
        print(f"    方案{i}: [{plan.theme}] 总价{plan.total_cost}元")
        for node in plan.timeline:
            print(f"      {node.start_time}-{node.end_time} | {node.poi.name}")

    print("\n" + "=" * 60)
    print("Phase 2 测试完成")
    print("=" * 60)


if __name__ == "__main__":
    test()
