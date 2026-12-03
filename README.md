# dsh-plugin-kanban

把 **自选股盯盘看板**（`smart_quant/kanban`，默认 `http://127.0.0.1:5000`）装进 DeepSeek Harness。

工具：

| 工具 | 作用 |
|------|------|
| `kanban_open` | 探测并启动看板，返回 URL |
| `kanban_summary` | 实时总资产 / 当日与浮动盈亏 / 持仓摘要 |
| `kanban_holdings_get` | 读当前持仓配置 |
| `kanban_holdings_set` | 手填保存持仓 |
| `kanban_holdings_import` | 粘贴 CSV / JSON / 交割明细导入 |
| `kanban_refresh` | 全量刷新（写盘） |

> 非投资建议。只读公开行情，**不下单**。不做券商 OCR / 登录。
>
> **定位：** 本机自用（需已有 `kanban/` Flask 看板）。尚未捆绑 Python 源码，**不能当市场插件指望别人装了就能用**。

## 前置

1. 本机已有看板源码（含 `app.py`），并通过下面之一找到：
   - 环境变量 `KANBAN_HOME`
   - `SMART_QUANT_ROOT/kanban`
   - 与本插件同级的 `../kanban`（仓库内开发）
2. Python 3 + Flask 等看板依赖可用：`py -3 app.py`
3. 其它可选：`KANBAN_URL`（如 `http://127.0.0.1:5000`）

`kanban_holdings_set`：**省略 `cash` 时会先读现有现金再保存**，不会隐式写成 0。

## 安装

从 GitHub：

```sh
dsh plugin --profile desktop add xlcongi/dsh-plugin-kanban
# 或
dsh plugin --profile desktop add https://github.com/xlcongi/dsh-plugin-kanban
```

本机路径（开发）：

```sh
dsh plugin --profile desktop add D:/trae_projects/smart_quant/dsh-plugin-kanban
```

或在 profile 的 `package.json` 里：

```json
"dsh-plugin-kanban": "link:D:/trae_projects/smart_quant/dsh-plugin-kanban"
```

并写入 `dsh.profile.bundles`，然后重启 DSH。

## 对话示例

- 「打开盯盘看板」→ `kanban_open`
- 「现在持仓盈亏怎样」→ `kanban_summary`
- 「导入这段持仓 CSV」→ `kanban_holdings_import`

## 与 Python 看板关系

本包是 **Cordis JS 工具层**，HTTP 调用本地 Flask；计算与 UI 仍在 `kanban/`。发布 npm 时需用户自备看板源码或自行设置 `KANBAN_HOME`。
