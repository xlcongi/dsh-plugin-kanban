# AGENTS.md — dsh-plugin-kanban

给接手本项目的会话（人或其他 Agent）看的操作约束。**每条都来自实际踩过的坑，不是风格偏好。**

## 这是什么

DeepSeek Harness 插件（Cordis JS 工具层）：把本机的「自选股盯盘看板」Flask 服务（默认 `http://127.0.0.1:5000`）封装成 6 个对话工具——打开看板、查汇总、读写持仓、导入交割单、触发刷新。

npm 包名 **`@xlcongi/dsh-plugin-kanban`**（scoped）。

> 无作用域的 `dsh-plugin-kanban` 是他人占位包，**不是本项目**，不要装、不要发。

## 目录结构

```
index.js                6 个 defineTool + apply(ctx)，全部包在 ctx.effect 里
lib/client.js           HTTP 客户端 + 探测/拉起 Flask（resolveKanbanHome / ensureBoard）
lib/format.js           文本卡片格式化（红涨绿跌语义仅展示）
cordis.patch.yml        bundle 行：id=kanban-board, name=dsh-plugin-kanban
package.json            name/version/description + dsh.bundle.patch
.github/workflows/publish.yml   tag 触发，OIDC 自动发布
```

## 发布流程（已通，不需要本机 npm 登录）

```powershell
cd D:\trae_projects\smart_quant\dsh-plugin-kanban
npm version patch          # 升版本（不要 --no-git-tag-version，它会跳过 tag）
git push --follow-tags     # 推 commit + tag，CI 自动发
```

推完等 1–2 分钟，然后核：

```powershell
npm view @xlcongi/dsh-plugin-kanban version
```

> CI 成功后 registry 可能仍返回旧版本几十秒（CDN 传播），不是失败。

## 最大的坑：Trusted Publisher 的权限位

npm 的可信发布者默认只给 **`npm stage publish`**（暂存发布），而工作流跑的是 **`npm publish`**（直接发布）。两者不匹配时，Actions 报：

```
npm error code E403
npm error 403 Forbidden - PUT https://registry.npmjs.org/@xlcongi%2fdsh-plugin-kanban
npm error 403 OIDC permission denied for this action
```

注意：**OIDC 令牌是拿到的**（provenance 也会签名成功），所以不要往 `id-token: write` 或 workflow 语法上找原因，就看权限位。

修复：https://www.npmjs.com/package/@xlcongi/dsh-plugin-kanban/settings → Trusted Publisher → **Edit** → 同时允许 `npm publish` 与 `npm stage publish` → 保存。

改完重跑失败的 run（`gh run rerun <id>` 或 Actions 页面 Re-run jobs），不需要重新打 tag。

## GitHub 推送：必须走 SSH over 443

本机 `github.com:443` 会被 DNS 污染（解析到错误 IP），HTTPS push 失败。remote 已设为：

```
git@ssh.github.com:xlcongi/dsh-plugin-kanban.git
```

并且 `ssh.github.com:443` 的 host key 在 `known_hosts` 里可能缺失，直接 push 会报 `Host key verification failed`。本机有一个包装脚本 `C:\Users\华为\.ssh\git-ssh-443.cmd`，用法：

```powershell
$env:GIT_SSH='C:\Users\华为\.ssh\git-ssh-443.cmd'; $env:GIT_SSH_VARIANT='ssh'
git push origin main
```

脚本会带 `-p 443 -i id_ed25519 -o StrictHostKeyChecking=no`。出现 `Identity file C:\Users\??\...` 的 warning 不影响推送——SSH agent 会补上身份。

## 包内容的硬约束

- `package.json` 的 `files` 白名单决定发布内容：只含 `index.js`、`lib`、`cordis.patch.yml`、`README.md`、`LICENSE`。新增文件要么加进白名单，要么确认不该发。
- `peerDependencies` 里 `@deepseek-ai/dsh-tools` 是 optional peer——运行时由 DSH 提供，本地 `node -e import(...)` 会解析失败，属正常。
- 工具注册必须包在 `ctx.effect(() => ctx.tools.register(...))` 里，否则热重载后工具不注销、重复注册。
- `kanban_holdings_set` 省略 `cash` 时必须先读现值再保存（见 `resolveCashOrPreserve`）。后端 `save_payload` 用 `payload.get("cash") or 0`，漏传就是**现金清零**。

## 已知限制（不要对外承诺没有的东西）

- **需要本机有看板源码**：`KANBAN_HOME` / `SMART_QUANT_ROOT/kanban` / 同级 `../kanban`，三者都找不到就报错。包内没有 Python。
- 因此**暂不上传 DSH 市场**：市场用户不会自带 `kanban/`，装了只会看到「未找到看板源码」。要上市场必须先做 B 方案（把 Python 打进 `python/`，用 `py -3` 走 stdio 启动）。
- 默认端口 5000，被占用时靠 `/api/holdings` 探针防误连；没有端口协商。
- 拉起的 Flask 是 `detached`，DSH 退出后进程仍在；没有单实例锁。

## 改动前检查清单

1. 6 个工具的 `defineTool` 签名是否仍匹配（`parameters` / `output.schema` / `render` / `execute`）
2. 新增工具是否都包了 `ctx.effect`
3. `cash` 相关路径是否仍会隐式清零
4. `package.json` 的 `files` 与版本号是否正确
5. 打 tag 前确认 `package.json.version` 与 tag 一致（CI 会校验）
6. 输出文案是否带「非投资建议」
