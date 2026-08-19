#!/usr/bin/env python3
"""
fcbmt-site 安全部署脚本
- 只读取 CLOUDFLARE_API_TOKEN 环境变量
- 自动识别 Token 类型 (cfut_ / cfat_)
- 使用正确的验证端点
- 验证通过后再执行部署
- 支持 dry-run
"""
import os
import sys
import json
import hashlib
import zipfile
import urllib.request
import urllib.error
import tempfile
from pathlib import Path

# === 配置 ===
BASE_DIR = Path(__file__).resolve().parent
PROJECT_NAME = "banquan-site"
ACCOUNT_ID = "8761f8f0c2c6a526fedad5b1a9d04393"
CF_API_BASE = "https://api.cloudflare.com/client/v4"

# Pages 项目部署端点
CF_PAGES_DEPLOY = f"{CF_API_BASE}/accounts/{ACCOUNT_ID}/pages/projects/{PROJECT_NAME}/deployments"

# Pages 项目读取端点 (用于验证权限)
CF_PAGES_GET = f"{CF_API_BASE}/accounts/{ACCOUNT_ID}/pages/projects/{PROJECT_NAME}"

# === 敏感文件排除 ===
SENSITIVE_PATTERNS = [
    "token", "password", "secret", "credential",
    ".env", ".wrangler", "deploy.py",
]

EXCLUDE_PATTERNS = [
    ".cftoken", ".env", ".env.*", ".git", ".github", ".wrangler",
    "__pycache__", "*.pyc", "*.pyo", "*.log", "*.tmp", "*.bak",
    "deploy.py", "site.zip", "*.zip", "*.rar", "*.7z",
    "*-backup", "*-archive",
    ".vscode", ".idea", "node_modules",
    ".DS_Store", "Thumbs.db",
]


def mask_string(s, show_chars=4):
    """安全地显示字符串前后少量字符"""
    if len(s) <= show_chars * 2:
        return "*" * len(s)
    return s[:show_chars] + "..." + s[-show_chars:]


def http_request(url, token, method="GET", data=None, content_type=None):
    """统一的 HTTP 请求方法，使用 Bearer Token"""
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", "Bearer " + token)
    if content_type:
        req.add_header("Content-Type", content_type)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read()), None
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")[:500]
        return None, {"code": e.code, "body": body}
    except Exception as e:
        return None, {"code": 0, "body": str(e)[:200]}


def verify_token(token):
    """
    根据 Token 前缀选择正确的验证端点。
    - cfut_ → GET /client/v4/user/tokens/verify
    - cfat_ → GET /client/v4/accounts/{ACCOUNT_ID}/tokens/verify
    不输出 Token 内容。
    """
    if not token:
        print("❌ CLOUDFLARE_API_TOKEN 环境变量未设置")
        print("   运行: set CLOUDFLARE_API_TOKEN=<your-token>")
        return False, None, None, None

    # 只读前缀判断类型
    if token.startswith("cfut_"):
        token_type = "User API Token"
        endpoint = f"{CF_API_BASE}/user/tokens/verify"
    elif token.startswith("cfat_"):
        token_type = "Account API Token"
        endpoint = f"{CF_API_BASE}/accounts/{ACCOUNT_ID}/tokens/verify"
    else:
        print("❌ 无法识别的 Token 前缀（既非 cfut_ 也非 cfat_），立即停止。")
        return False, None, None, None

    print(f"\n🔑 Token 类型: {token_type}")
    print(f"   验证端点: {mask_string(endpoint, 8)}")

    result, error = http_request(endpoint, token)

    if error:
        code = error["code"]
        if code == 403:
            print(f"❌ Token 验证失败 (HTTP 403)")
            print(f"   Token 可能已过期、被撤销，或无权限访问该校验端点。")
        elif code == 404:
            print(f"❌ 验证端点不存在 (HTTP 404)")
            print(f"   请确认 Account ID 是否正确: {mask_string(ACCOUNT_ID, 4)}")
        else:
            print(f"❌ Token 验证失败 (HTTP {code})")
        return False, token_type, endpoint, None

    if result and result.get("success"):
        print(f"✅ Token 验证成功")
        return True, token_type, endpoint, result
    else:
        print("❌ Token 验证返回失败")
        return False, token_type, endpoint, result


def check_pages_access(token, token_type):
    """
    验证 Token 对 Pages 项目的访问权限。
    - 读取 Pages 项目信息
    - 确认 Account ID 正确、项目名称正确
    - 确认 Token 具备 Pages 权限
    """
    print(f"\n📄 检查 Pages 项目访问权限...")
    print(f"   Account ID:  {mask_string(ACCOUNT_ID, 4)}")
    print(f"   项目名称:    {PROJECT_NAME}")

    result, error = http_request(CF_PAGES_GET, token)

    if error:
        code = error["code"]
        if code == 403:
            print(f"❌ Pages 项目读取被拒绝 (HTTP 403)")
            print(f"   ⚠️  Token 已验证有效，但对该 Pages 项目无访问权限。")
            print(f"   可能原因：")
            print(f"     1. Token 权限范围不正确（缺少 Cloudflare Pages Edit 权限）")
            print(f"     2. Token 绑定了错误的账户")
            print(f"     3. deploy.py 使用了错误的 Account ID: {mask_string(ACCOUNT_ID, 4)}")
            return False
        elif code == 404:
            print(f"❌ Pages 项目不存在 (HTTP 404)")
            print(f"   请确认 Account ID 和项目名称均正确。")
            print(f"   Account ID: {mask_string(ACCOUNT_ID, 4)}")
            print(f"   项目名称: {PROJECT_NAME}")
            return False
        else:
            print(f"❌ Pages 项目读取失败 (HTTP {code})")
            return False

    if result and result.get("success"):
        proj = result.get("result", {})
        print(f"✅ Pages 项目读取成功")
        print(f"   项目名称: {proj.get('name', 'N/A')}")
        print(f"   生产分支: {proj.get('production_branch', 'N/A')}")
        subdomain = proj.get("subdomain", "")
        if subdomain:
            print(f"   子域名:   {subdomain}")
        return True

    print("❌ Pages 项目读取返回失败")
    return False


def should_exclude(name):
    for pat in EXCLUDE_PATTERNS:
        if pat.startswith("*"):
            if name.endswith(pat[1:]) or name.endswith(pat[1:].upper()):
                return True
        elif name == pat:
            return True
    return False


def scan_sensitive(file_list):
    """扫描文件名，发现敏感词立即报错"""
    for f in file_list:
        lower = f.lower()
        for pat in SENSITIVE_PATTERNS:
            if pat in lower:
                print(f"❌ 安全扫描失败：发现敏感文件 → {f}")
                print(f"   匹配敏感词: {pat}")
                sys.exit(1)
    print("✅ 敏感文件扫描通过")


def create_deployment_package():
    """创建临时部署压缩包"""
    print("\n📦 生成部署包...")

    all_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        dirs[:] = [d for d in dirs if not should_exclude(d)]

        for f in files:
            if should_exclude(f):
                continue
            full_path = Path(root) / f
            rel_path = full_path.relative_to(BASE_DIR).as_posix()
            all_files.append((full_path, rel_path))

    scan_sensitive([r for _, r in all_files])

    tmp_zip = tempfile.NamedTemporaryFile(suffix=".zip", delete=False)
    zip_path = tmp_zip.name
    tmp_zip.close()

    manifest = {}
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for full_path, rel_path in sorted(all_files):
            zf.write(full_path, rel_path)
            with open(full_path, "rb") as f:
                manifest[rel_path] = hashlib.sha1(f.read()).hexdigest()

    print(f"   文件数: {len(all_files)}")
    for _, rel_path in sorted(all_files):
        print(f"   ├─ {rel_path}")

    return zip_path, manifest


def upload_deployment(zip_path, manifest, token):
    """上传部署包到 Cloudflare Pages"""
    with open(zip_path, "rb") as fh:
        data = fh.read()

    boundary = "----CFBoundary2026"
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="manifest"\r\n'
        "Content-Type: application/json\r\n"
        "\r\n"
        f"{json.dumps(manifest)}\r\n"
    ).encode()
    body += (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="site.zip"\r\n'
        "Content-Type: application/zip\r\n"
        "\r\n"
    ).encode()
    body += data
    body += f"\r\n--{boundary}--\r\n".encode()

    print("\n🚀 上传部署中...")
    result, error = http_request(
        CF_PAGES_DEPLOY, token,
        method="POST", data=body,
        content_type=f"multipart/form-data; boundary={boundary}",
    )

    if error:
        code = error["code"]
        print(f"❌ HTTP {code}")
        if error["body"]:
            print(f"   {error['body'][:300]}")
        return False

    if result and result.get("success"):
        deploy_info = result["result"]
        print("✅ 部署成功")
        print(f"   URL: {deploy_info.get('url', 'N/A')}")
        print(f"   环境: {deploy_info.get('environment', 'production')}")
        stage = deploy_info.get("latest_stage", {})
        print(f"   状态: {stage.get('name', 'N/A')}")
        return True

    errors = result.get("errors", []) if result else []
    for e in errors:
        print(f"❌ Cloudflare 错误: {e.get('message', str(e)[:200])}")
    return False


def cleanup(zip_path):
    """清理临时文件"""
    try:
        os.unlink(zip_path)
        print("🧹 临时文件已清理")
    except Exception:
        pass


def main():
    print("=" * 50)
    print("  板材智库中文站 安全部署工具 v3")
    print("=" * 50)

    dry_run = "--dry-run" in sys.argv

    if dry_run:
        print("⚠️  DRY-RUN 模式")
    elif len(sys.argv) < 2 or sys.argv[1] not in ("DEPLOY", "fcbmt-site"):
        print()
        print("用法:")
        print("  python deploy.py --dry-run        # 仅检查，不上传")
        print("  python deploy.py DEPLOY banquan-site # 真实部署")
        print()
        sys.exit(0)
    elif sys.argv[1] == "DEPLOY" and (len(sys.argv) < 3 or sys.argv[2] != "fcbmt-site"):
        print('❌ 部署确认失败，请输入完整命令: python deploy.py DEPLOY banquan-site')
        sys.exit(1)

    # ==================================================================
    # Phase 1: 读取 Token（只从环境变量）
    # ==================================================================
    token = os.environ.get("CLOUDFLARE_API_TOKEN")
    if not token:
        print("❌ CLOUDFLARE_API_TOKEN 环境变量未设置")
        print("   运行: set CLOUDFLARE_API_TOKEN=<your-token>")
        sys.exit(1)

    # ==================================================================
    # Phase 2: Token 类型识别 + 验证
    # ==================================================================
    token_ok, token_type, verify_endpoint, verify_result = verify_token(token)
    if not token_ok:
        print("\n⛔ Token 验证失败，部署中止。不删除任何本地文件。")
        sys.exit(1)

    # ==================================================================
    # Phase 3: Pages 项目读取 + 权限确认
    # ==================================================================
    pages_ok = check_pages_access(token, token_type)
    if not pages_ok:
        print("\n⛔ Pages 项目访问验证失败，部署中止。不删除任何本地文件。")
        sys.exit(1)

    # ==================================================================
    # Phase 4: 生成部署包
    # ==================================================================
    print("\n" + "─" * 40)
    print("📋 验证报告")
    print(f"   Token 类型:     {token_type}")
    print(f"   验证端点:       已通过")
    print(f"   Account ID:     {mask_string(ACCOUNT_ID, 4)}")
    print(f"   Pages 项目:     {PROJECT_NAME} ✅")
    print(f"   Token 验证:     ✅ 成功")
    print(f"   Pages 读取:     ✅ 成功")
    print(f"   可继续部署:     ✅ 是")
    print("─" * 40)

    zip_path, manifest = create_deployment_package()

    if dry_run:
        print("\n🔍 DRY-RUN 模式 — 不执行真实上传")
        print(f"   项目: {PROJECT_NAME}")
        print(f"   文件数: {len(manifest)}")
        print("✅ Dry-run 通过（未上传）")
        cleanup(zip_path)
        return

    # ==================================================================
    # Phase 5: 正式部署
    # ==================================================================
    success = upload_deployment(zip_path, manifest, token)
    cleanup(zip_path)

    if success:
        print("\n✅ 全部完成")
    else:
        print("\n❌ 部署失败，不删除任何本地文件。")
        sys.exit(1)


if __name__ == "__main__":
    main()
