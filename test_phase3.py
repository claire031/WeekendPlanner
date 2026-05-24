"""Phase 3 测试脚本：验证 T1 -> T2 -> T2.5 -> T3 串联"""
import sys
import asyncio
sys.path.insert(0, ".")

from data.loader import load_poi_db, load_social_db
from tools.t1_intent_parser import IntentParser
from tools.t2_recommender import NearbyRecommender
from tools.t2_5_social_checker import SocialMediaChecker
from tools.t3_venue_checker import VenueChecker


async def test():
    print("=" * 60)
    print("Phase 3 测试：T2.5 社交验证 + T3 场所校验")
    print("=" * 60)

    poi_db = load_poi_db()
    social_db = load_social_db()
    print(f"已加载 {len(poi_db)} 条 POI，{len(social_db)} 条社交评价\n")

    t1 = IntentParser()
    t2 = NearbyRecommender(poi_db)
    t2_5 = SocialMediaChecker(social_db, opencli_available=False)
    t3 = VenueChecker()

    # 测试：家庭亲子线（预期 r004 很久以前因排队/装修被降级）
    query = "今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远"
    print(f"[输入] {query}")

    intent = t1.parse(query)
    print(f"[T1] scene={intent.scene}, duration={intent.duration_minutes}min\n")

    plans = t2.recommend(intent)
    print(f"[T2] 输出 {len(plans)} 套方案（验证前）：")
    for i, plan in enumerate(plans, 1):
        print(f"  方案{i}: [{plan.theme}]")
        for node in plan.timeline:
            print(f"    {node.start_time}-{node.end_time} | {node.poi.name} (评分{node.poi.rating})")
    print()

    # T2.5 社交验证
    plans = await t2_5.check(plans, demo_mode=False)
    print(f"[T2.5] 社交验证后（OpenCLI 未启用，Mock 模式）：")
    for i, plan in enumerate(plans, 1):
        print(f"  方案{i}: [{plan.theme}] social_adjusted={plan.social_adjusted}")
        if plan.red_flags:
            for flag in plan.red_flags:
                print(f"    [警告] {flag}")
        else:
            print(f"    [正常] 无 Red Flag")
        for node in plan.timeline:
            print(f"    {node.poi.name} ({node.poi.category_l2})")
    print()

    # T3 场所校验
    print("[T3] 场所校验（Mock 排队/余位）：")
    for i, plan in enumerate(plans, 1):
        result = await t3.check(plan)
        status = "[可行]" if result["is_feasible"] else "[不可行]"
        print(f"  方案{i}: {status}")
        if result["issues"]:
            for issue in result["issues"]:
                sev = "[高]" if issue["severity"] == "high" else "[中]"
                print(f"    {sev} [{issue['type']}] {issue['message']} ({issue['poi_name']})")
        else:
            print(f"    无异常")
    print()

    # 测试：朋友线（预期 r005 gaga 因服务差被预警）
    query2 = "4个朋友下午聚会，适合聊天拍照"
    print(f"[输入2] {query2}")
    intent2 = t1.parse(query2)
    plans2 = t2.recommend(intent2)
    plans2 = await t2_5.check(plans2)
    print(f"[T2.5] 朋友线社交验证结果：")
    for i, plan in enumerate(plans2, 1):
        print(f"  方案{i}: [{plan.theme}]")
        for flag in plan.red_flags:
            print(f"    [警告] {flag}")
        if not plan.red_flags:
            print(f"    [正常] 无 Red Flag")

    print("\n" + "=" * 60)
    print("Phase 3 测试完成")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test())
