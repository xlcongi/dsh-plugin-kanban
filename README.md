# @xlcongi/dsh-plugin-kanban

**自选股盯盘看板** DeepSeek Harness 插件：在对话里打开看板、查看当日与浮动盈亏、手填或导入持仓。

> 非投资建议。只读公开行情，**不下单**。不做券商登录 / OCR。

## 能做什么

| 工具 | 作用 |
|------|------|
| `kanban_open` | 打开盯盘看板（浏览器地址） |
| `kanban_summary` | 总资产 / 现金 / 当日与浮动盈亏 / 持仓摘要 |
| `kanban_holdings_get` | 读取当前持仓配置 |
| `kanban_holdings_set` | 手填保存持仓（未传现金时保留原现金，不会误清零） |
| `kanban_holdings_import` | 粘贴 CSV、JSON 或交割明细导入 |
| `kanban_refresh` | 全量刷新行情与报告 |

## 安装

```sh
dsh plugin --profile desktop add @xlcongi/dsh-plugin-kanban
```

或：

```sh
dsh plugin --profile desktop add xlcongi/dsh-plugin-kanban
```

安装后重启 DSH。首次使用请设置环境变量 `KANBAN_HOME` 指向看板程序目录（内含 `app.py`），或确认看板已在 `http://127.0.0.1:5000` 运行。

## 使用示例

- 「打开盯盘看板」
- 「现在持仓盈亏怎样」
- 「导入这段持仓 CSV」

## 说明

插件通过本机看板服务展示页面与计算盈亏；数据留在本机，不上传券商账户。
