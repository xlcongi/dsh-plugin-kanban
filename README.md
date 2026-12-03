# @xlcongi/dsh-plugin-kanban

把 **自选股盯盘看板**（本机 Flask，默认 `http://127.0.0.1:5000`）装进 DeepSeek Harness。

> 非投资建议。只读公开行情，**不下单**。不做券商 OCR / 登录。
>
> **定位：本机自用 / 开发插件。** 需已有 `kanban/` 源码（`KANBAN_HOME`）。尚未捆绑 Python，**不能当市场插件指望别人装了就能用**。
>
> **npm 名说明：** 无作用域的 `dsh-plugin-kanban@0.0.1` 是他人占位包，与本仓库无关。请装 **`@xlcongi/dsh-plugin-kanban`**。

## 工具

| 工具 | 作用 |
|------|------|
| `kanban_open` | 探测并启动看板，返回 URL |
| `kanban_summary` | 实时总资产 / 当日与浮动盈亏 / 持仓摘要 |
| `kanban_holdings_get` | 读当前持仓配置 |
| `kanban_holdings_set` | 手填保存持仓（省略 `cash` 会保留现有现金，不会写成 0） |
| `kanban_holdings_import` | 粘贴 CSV / JSON / 交割明细导入 |
| `kanban_refresh` | 全量刷新（写盘） |

## 前置

1. 本机看板源码（含 `app.py`），通过其一找到：`KANBAN_HOME` / `SMART_QUANT_ROOT/kanban` / 同级 `../kanban`
2. `py -3 app.py` 可跑
3. 可选：`KANBAN_URL=http://127.0.0.1:5000`

## 安装

npm（已发布 0.1.1）：

```sh
dsh plugin --profile desktop add @xlcongi/dsh-plugin-kanban
```

GitHub：

```sh
dsh plugin --profile desktop add xlcongi/dsh-plugin-kanban
```

本机开发 link：在 profile `package.json`：

```json
"@xlcongi/dsh-plugin-kanban": "link:D:/trae_projects/smart_quant/dsh-plugin-kanban"
```

并写入 `dsh.profile.bundles`，重启 DSH。

## 发布（维护者）

1. 首次：本机 `npm login` → `npm publish --access public`（OIDC 不能创建全新包）
2. 在 npm 包设置里加 Trusted Publisher：GitHub `xlcongi/dsh-plugin-kanban` / workflow `publish.yml`
3. 之后：`npm version patch` → `git push --tags` 走 Actions

## 与 Python 看板关系

本包是 Cordis JS 工具层，HTTP 调本地 Flask；UI/计算仍在你的 `kanban/`。
