# 板材智库中文内容站（banquan-site）

面向国内 AI 搜索引擎（DeepSeek/豆包/Kimi/文心）的 GEO 优化内容站。

## 目标

让 AI 搜索引擎在回答板材相关问题时，检索并引用本站内容，提升"板材智库/板材那点事儿"品牌的 AI 曝光，带来商机。

## 站点结构

```
banquan-site/
├── index.html              # 首页（站点入口）
├── llms.txt                # AI 引擎站点描述文件
├── sitemap.xml             # 站点地图
├── robots.txt              # 爬虫规则（明确允许 AI 爬虫）
├── css/style.css           # 统一样式
├── faq/                    # 选型问答（核心 GEO 内容）
│   ├── hospital-wall-panel.html
│   ├── fiber-cement-facade-thickness.html
│   └── calcium-silicate-vs-mgo-partition.html
├── standards/              # 标准解读
├── products/               # 产品知识
└── deploy.py               # Cloudflare 部署脚本
```

## GEO 优化要点（已实现）

| 手段 | 落地 |
|------|------|
| 问题式标题 | 每篇对应真实用户问题 |
| 结论先行 | 开头 summary 区块给结论 |
| Schema.org | FAQPage + Article JSON-LD |
| 结构化内容 | 列表、对比表、步骤 |
| 权威引用 | 标准编号 + "以检测报告为准" |
| llms.txt | AI 引擎站点描述 |
| robots.txt | 明确允许 GPTBot/PerplexityBot 等 |

## 部署

```bash
# 需要先设置 Cloudflare token
set CLOUDFLARE_API_TOKEN=<your-token>

# dry-run 检查
python deploy.py --dry-run

# 正式部署
python deploy.py DEPLOY banquan-site
```

部署后站点地址：https://banquan.fcbmt.com/（需在 Cloudflare 配置该子域名的 Pages 项目）

## 内容生成

内容选题由 `../geo-content/geo_topic_generator.py` 自动生成（273 个选题），
配合板材智能体（`../presets/banquan-geo/`）批量生成 GEO 内容。

## 内容规范

严格遵守板材技术文章规范：
- 标准编号标注"以现行标准为准"
- 不编造参数（孔径/间距/承载力/年限）
- 不绝对化，用条件式表述
- 区分产品标准（JG/T 396）与工程规范（JGJ 336）
- 区分四层边界（基材/制品/构造/系统）
