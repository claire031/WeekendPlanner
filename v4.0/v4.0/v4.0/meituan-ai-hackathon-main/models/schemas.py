from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, Field


class UserIntent(BaseModel):
    """T1 输出：结构化用户意图"""
    scene: Literal["family", "friends", "couple", "elderly", "explore"] = "family"
    duration_minutes: int = 300
    radius_km: float = 5.0
    start_time: str = ""           # HH:MM 格式，来自用户输入或显式请求
    constraints: Dict[str, Any] = Field(default_factory=dict)
    weights: Dict[str, float] = Field(default_factory=dict)
    soft_preferences: List[str] = Field(default_factory=list)
    budget_hint: str = ""
    category_preferences: List[str] = Field(default_factory=list)  # 品类偏好，如["日料","火锅"]
    explicit_poi_names: List[str] = Field(default_factory=list)    # 用户query中明确指名的POI名称


class POI(BaseModel):
    """单个地点，含全部 v2 字段，缺失字段由 loader.py 填充默认值"""
    poi_id: str
    name: str
    district: str = ""
    category_l1: str = ""          # 餐饮/电影/娱乐
    category_l2: str = ""          # 火锅/影城/展览

    # 场景标签
    kid_friendly_tag: bool = False
    social_tag: bool = False
    dating_tag: bool = False
    elderly_tag: bool = False      # v2 新增，默认 False
    explore_tag: bool = False      # v2 新增，默认 False

    # 功能/氛围
    function_tag: str = ""         # 主力消费/过渡衔接/收尾点缀/开场放电
    vibe_tag: str = ""             # 热闹型/安静型/打卡型

    # 评分/价格
    rating: float = 4.0
    avg_price: int = 100
    recommend_dishes: List[str] = Field(default_factory=list)
    review_tags: List[str] = Field(default_factory=list)

    # 设施
    has_kids_meal: bool = False
    parking_easy: bool = False
    has_private_room: bool = False
    allow_pet: bool = False

    # 营业/时长
    is_paid: bool = False
    need_booking: bool = False
    open_time: str = "09:00-22:00"
    suggested_duration: int = 90    # 建议停留分钟数

    # 地址
    address: str = ""

    # 外部真实数据来源（高德等）
    source: str = "local"
    source_id: str = ""
    location: str = ""             # "lng,lat"
    longitude: float = 0.0
    latitude: float = 0.0
    adcode: str = ""
    business_hours: str = ""
    amap_type: str = ""
    distance_m: int = 0
    travel_time_minutes: int = 0
    weather_summary: str = ""
    activity_source: str = ""      # restaurant/free_activity/entertainment/amap/local

    # T2.5 社交真实信号（百度 Place 等）
    social_signal_source: str = ""
    social_uid: str = ""
    social_place_name: str = ""
    social_address: str = ""
    social_detail_url: str = ""
    social_overall_rating: float = 0.0
    social_comment_num: int = 0
    social_image_num: int = 0
    social_favorite_num: int = 0
    social_checkin_num: int = 0
    social_heat_score: float = 0.0
    social_price: float = 0.0
    social_shop_hours: str = ""
    social_content_tag: str = ""
    social_sample_comments: List[Dict[str, Any]] = Field(default_factory=list)

    # 语义增强分数（T2 精排用），loader.py 会尝试从数据读取，缺失则运行时计算
    kid_friendly_score: float = 0.0
    healthy_fit_score: float = 0.0
    social_photo_score: float = 0.0
    group_seat_score: float = 0.0
    romantic_score: float = 0.0
    elderly_score: float = 0.0
    decision_weight: float = 0.5

    class Config:
        # 允许从中文别名或其他字段名映射时更灵活
        populate_by_name = True


class PlanPOI(BaseModel):
    """方案中的单个节点（含时间编排）"""
    poi: POI
    start_time: str = ""           # HH:MM 格式
    end_time: str = ""
    action_type: Optional[str] = None


class Plan(BaseModel):
    """一套完整方案"""
    plan_id: str
    theme: str = ""
    start_time: str = ""
    timeline: List[PlanPOI] = Field(default_factory=list)
    total_cost: float = 0.0
    travel_distance: float = 0.0   # km，Mock 或后续计算
    radar_scores: Dict[str, float] = Field(default_factory=dict)
    social_adjusted: bool = False
    red_flags: List[str] = Field(default_factory=list)
    venue_issues: List[Dict[str, Any]] = Field(default_factory=list)


class Action(BaseModel):
    """T4 执行时的原子动作"""
    action_id: str
    action_type: Literal[
        "reserve_restaurant", "buy_ticket", "order_delivery",
        "queue_take_number", "book_experience", "call_car", "cancel_order"
    ] = "reserve_restaurant"
    poi_id: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    dependencies: List[str] = Field(default_factory=list)
    is_critical: bool = True


class Receipt(BaseModel):
    """T4 成功回执"""
    action_id: str
    action_type: str
    poi_name: str
    order_no: str
    status: Literal["confirmed", "queued", "prepaid", "cancelled"] = "confirmed"
    qr_code: Optional[str] = None
    eta: Optional[str] = None


class Failure(BaseModel):
    """T4 失败记录"""
    action_id: str
    action_type: str
    poi_name: str = ""
    reason: str
    error_code: str = "UNKNOWN"
    fallback_options: List[Dict[str, Any]] = Field(default_factory=list)


class SocialReview(BaseModel):
    """单条社交评价摘要"""
    source: str = "mock"           # "小红书"/"微博"/"大众点评"/"mock"
    sentiment: Literal["positive", "negative", "neutral"] = "neutral"
    key_quote: str = ""
    recency: str = "1月内"          # "3天内"/"1周内"/"1月内"


class SocialCheckOutput(BaseModel):
    """T2.5 输出"""
    poi_reviews: Dict[str, List[SocialReview]] = Field(default_factory=dict)
    adjusted_scores: Dict[str, float] = Field(default_factory=dict)
    red_flags: List[str] = Field(default_factory=list)
    downgrade_reasons: Dict[str, str] = Field(default_factory=dict)
    replaced_pois: Dict[str, str] = Field(default_factory=dict)


class AgentState(BaseModel):
    """状态机返回给前端的统一结构"""
    state: Literal[
        "idle", "parsing", "planning", "social_checking",
        "checking", "awaiting_confirm", "executing",
        "fallback", "done", "error"
    ] = "idle"
    message: str = ""              # 自然语言状态说明
    plans: List[Plan] = Field(default_factory=list)
    selected_plan: Optional[Plan] = None
    receipts: List[Receipt] = Field(default_factory=list)
    failures: List[Failure] = Field(default_factory=list)
    im_payload: Optional[Dict[str, Any]] = None
    modify_history: List[Dict[str, Any]] = Field(default_factory=list)


class NoteCreateRequest(BaseModel):
    """发布笔记请求"""
    id: Optional[str] = None
    title: str = ""
    content: str = ""
    images: List[str] = Field(default_factory=list)
    author: str = "我"
    avatar: str = "🧑🏻"
    area: str = "北京"
    badge: str = "笔记"
    tags: List[str] = Field(default_factory=list)
    spots: List[str] = Field(default_factory=list)
    cover_gradient: str = "linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)"
    cover_title: str = "我的笔记"


class NoteGenerateTextRequest(BaseModel):
    """AI 生成笔记文案请求"""
    theme: str = ""
    timeline: List[Dict[str, Any]] = Field(default_factory=list)
    style: str = "小红书风格"
    user_hint: str = ""


class NoteGenerateImageRequest(BaseModel):
    """AI 生成图片请求（预留接口）"""
    prompt: str = ""
    style: str = "写实风格"


class InviteRequest(BaseModel):
    """发送邀约请求"""
    from_user: str = "匿名用户"
    message: str = ""


class Invite(BaseModel):
    """邀约记录"""
    id: str
    note_id: str
    note_title: str = ""
    from_user: str = "匿名用户"
    to_author: str = ""
    message: str = ""
    created_at: str = ""
    read: bool = False
