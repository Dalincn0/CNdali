#!/usr/bin/env python3
"""
GEO 内容选题生成器
把核心关键词库转换为 GEO 优化的问题式内容选题清单。

问题式标题是 GEO 的核心：用户会直接问 AI 的问题，
AI 引擎检索时更倾向引用能直接回答问题的结构化内容。

输入：核心关键词库.csv（254条）+ 长尾关键词候选库.csv（21条）
输出：geo-content/选题清单.md（问题式标题 + 内容类型 + 优先级）

运行：python3 geo_topic_generator.py
"""

import csv
import os
from pathlib import Path

# 关键词库位置
KW_DIR = Path(r"D:\Hermes工作区\水泥基板材行业情报\02_来源与关键词")
CORE_KW = KW_DIR / "核心关键词库.csv"
LONGTAIL_KW = KW_DIR / "长尾关键词候选库.csv"

# 输出目录
OUT_DIR = Path(r"D:\Hermes工作区\CNdali\geo-content")
OUT_FILE = OUT_DIR / "选题清单.md"

# 关键词类型 → 问题式标题模板
# 按"加入原因/产品分类/商业意图"字段判断内容类型
def build_question(kw: dict) -> str:
    """根据关键词生成问题式标题"""
    raw = kw.get("原始关键词", "").strip()
    reason = kw.get("加入原因", "")
    intent = kw.get("商业意图", "")
    product = kw.get("产品分类", "")
    app = kw.get("应用分类", "")

    # 幕墙/干挂类 → 技术问题
    if "幕墙" in raw or "干挂" in raw:
        return f"{raw}怎么做？板厚、龙骨与规范依据详解"
    # 防火类 → 防火问题
    if "防火" in raw or "耐火" in raw or "抗爆" in raw or "泄爆" in raw:
        return f"{raw}能达到什么等级？选型与检测要点"
    # 隔墙/吊顶类 → 应用问题
    if "隔墙" in raw or "吊顶" in raw:
        return f"{raw}怎么选？做法、龙骨与验收要点"
    # 价格类 → 采购问题
    if "价格" in raw or "多少钱" in raw or "报价" in raw:
        return f"{raw}是多少？影响价格的因素有哪些"
    # 开裂/缺陷类 → 质量问题
    if "开裂" in raw or "变形" in raw or "脱落" in raw or "返碱" in raw:
        return f"{raw}的原因是什么？如何预防和处理"
    # 对比类 → 对比问题
    if "区别" in raw or "对比" in raw or "哪个好" in raw:
        return f"{raw}？性能、适用场景与成本对比"
    # 默认为选型问题
    return f"{raw}怎么选？性能参数、适用场景与注意事项"


def classify_content(kw: dict) -> str:
    """判断内容类型"""
    raw = kw.get("原始关键词", "")
    reason = kw.get("加入原因", "")
    if "幕墙" in raw or "干挂" in raw:
        return "技术方案"
    if "防火" in raw or "耐火" in raw or "抗爆" in raw:
        return "标准解读"
    if "价格" in raw or "多少钱" in raw:
        return "采购问答"
    if "开裂" in raw or "变形" in raw or "脱落" in raw:
        return "质量答疑"
    if "区别" in raw or "对比" in raw or "哪个好" in raw:
        return "对比分析"
    if "隔墙" in raw or "吊顶" in raw or "装饰" in raw or "挂板" in raw:
        return "应用方案"
    return "选型指南"


def main():
    topics = []
    seen_titles = set()

    # 读取核心关键词库
    if CORE_KW.exists():
        with open(CORE_KW, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                kw = {k.strip(): (v or "").strip() for k, v in row.items()}
                raw = kw.get("原始关键词", "").strip()
                if not raw:
                    continue
                priority = kw.get("优先级", "B")
                question = build_question(kw)
                if question in seen_titles:
                    continue
                seen_titles.add(question)
                topics.append({
                    "问题式标题": question,
                    "原始关键词": raw,
                    "标准关键词": kw.get("标准关键词", raw),
                    "内容类型": classify_content(kw),
                    "优先级": priority,
                    "产品分类": kw.get("产品分类", ""),
                    "应用分类": kw.get("应用分类", ""),
                })

    # 读取长尾关键词库
    if LONGTAIL_KW.exists():
        with open(LONGTAIL_KW, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                kw = {k.strip(): (v or "").strip() for k, v in row.items()}
                raw = kw.get("原始关键词", "").strip()
                if not raw:
                    continue
                question = build_question(kw)
                if question in seen_titles:
                    continue
                seen_titles.add(question)
                topics.append({
                    "问题式标题": question,
                    "原始关键词": raw,
                    "标准关键词": kw.get("标准关键词", raw),
                    "内容类型": classify_content(kw),
                    "优先级": kw.get("优先级", "B"),
                    "产品分类": "",
                    "应用分类": "",
                })

    # 排序：S > A > B
    prio_order = {"S": 0, "A": 1, "B": 2, "C": 3}
    topics.sort(key=lambda t: prio_order.get(t["优先级"], 9))

    # 写选题清单
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write("# 板材智库 GEO 内容选题清单\n\n")
        f.write(f"> 由核心关键词库（{len(topics)} 个选题）自动生成\n")
        f.write("> 问题式标题是 GEO 核心：用户直接问 AI 的问题，AI 引擎最易引用\n\n")

        # 按内容类型分组统计
        type_counts = {}
        for t in topics:
            type_counts[t["内容类型"]] = type_counts.get(t["内容类型"], 0) + 1
        f.write("## 内容类型分布\n\n")
        for typ, cnt in sorted(type_counts.items(), key=lambda x: -x[1]):
            f.write(f"- {typ}: {cnt} 篇\n")
        f.write("\n---\n\n")

        # 详细清单
        f.write("## 选题清单（按优先级排序）\n\n")
        f.write("| # | 问题式标题 | 内容类型 | 优先级 | 关键词 |\n")
        f.write("|---|-----------|---------|--------|--------|\n")
        for i, t in enumerate(topics, 1):
            f.write(f"| {i} | {t['问题式标题']} | {t['内容类型']} | {t['优先级']} | {t['原始关键词']} |\n")

        # 高优先级选题（S级）
        s_topics = [t for t in topics if t["优先级"] == "S"]
        f.write(f"\n## 高优先级选题（S级，共 {len(s_topics)} 篇，建议优先产出）\n\n")
        for t in s_topics:
            f.write(f"- 【{t['内容类型']}】{t['问题式标题']}\n")

    print(f"✅ 生成 {len(topics)} 个 GEO 内容选题")
    print(f"   S级（优先）: {len([t for t in topics if t['优先级']=='S'])} 篇")
    print(f"   输出: {OUT_FILE}")


if __name__ == "__main__":
    main()
