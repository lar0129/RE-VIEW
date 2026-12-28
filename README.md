<img src="web/mark.svg" width="88" alt="RE:VIEW">

# RE:VIEW 个人时间复盘

ActivityWatch 记录前台活动，RE:VIEW 在本机分析并生成报告。Windows 安装目录为 `D:\Software\DayScope`。

## Mac 安装

1. 在 macOS 14 或更高版本安装 Node.js 22.14+ 和 ActivityWatch。可用 Homebrew 运行 `brew install node` 和 `brew install --cask activitywatch`。
2. 从 [GitHub Actions](https://github.com/lar0129/RE-VIEW/actions/workflows/test.yml) 最近一次成功运行下载 `RE-VIEW-macOS-universal`，解压其中的 ZIP，将 `RE-VIEW.app` 拖入「应用程序」。支持 Apple Silicon 和 Intel，使用临时签名，未公证。
3. 打开 RE-VIEW 即可启动 ActivityWatch 和[本机看板](http://127.0.0.1:47831/?mode=live)。首次使用可能需等待一两分钟。按需在「隐私与安全性」中允许 ActivityWatch 使用辅助功能以读取窗口标题。
4. 点击菜单栏的 RV 时钟可重新打开或退出看板。退出看板后 ActivityWatch 会继续记录，可在它自己的菜单栏中退出。需要自启时将 RE-VIEW 加入登录项。

应用版的设置、报告和密钥以 `~/Library/Application Support/RE-VIEW/` 为根目录，服务日志为该目录下的 `server.log`。从源码运行时用 `zsh RE-VIEW.command`，数据仍保存在项目目录。两种方式共用 47831 端口，请勿同时启动。开发者可运行 `bash macos/build.sh && bash macos/test.sh` 在 `dist/` 生成并验证安装包。

## Windows 初次配置

1. 双击桌面 **RE-VIEW**（等同于 `Start-Recording.cmd`），等待 1–2 分钟后查看[本机数据](http://127.0.0.1:47831/?mode=live)。只想看示例可运行 `Preview.cmd`。
2. 要记录具体网页和搜索词，安装 [Chrome / Edge](https://chromewebstore.google.com/detail/nglaklhklhcoonedhgnpgddginnjdadi) 或 [Firefox 扩展](https://addons.mozilla.org/firefox/addon/aw-watcher-web/)。仅记录此后的活动，搜索词取自支持的结果页网址。
3. 在「本机数据 → 右上角设置」调整目标、项目关键词和分类，保存。新电脑需先装 Node.js 22.14+，把 [ActivityWatch 经典版 Windows ZIP](https://github.com/ActivityWatch/activitywatch/releases/tag/v0.14.6) 解压到 `vendor`，确保有 `vendor\activitywatch\aw-qt.exe`。

## 登录后全自动运行

- **只需设置一次**。双击 `Enable-Login.cmd`。此后每次登录 Windows，采集和复盘服务自动在后台启动，无需打开网页。登录前不记录。当天要立即运行，双击桌面快捷方式。
- **自动出报告**。在本机设置勾选「自动生成日报」并保存。默认每晚 22:30 生成，周日、月末、年末追加总结。电脑关机错过的任务会在服务重启后补跑。
- **可选 AI 和推送**。将 `.env.example` 复制成 `.env`，按需填写 `AI_URL`（完整 Chat Completions 地址）、`AI_MODEL`、`AI_KEY`，以及 `WEBHOOK_URL` 或 `NOTION_TOKEN` 和 `NOTION_PAGE_ID`。授权 Notion 集成写入父页面。运行 `Stop-Dashboard.cmd` 后双击桌面快捷方式，再勾选 AI 或推送并保存。手动生成不会推送。
- **关闭**。`Disable-Login.cmd` 取消下次自启。现在要停止采集，从托盘退出 ActivityWatch。`Stop-Dashboard.cmd` 单独停止网页和定时任务。

## 什么时候停计

连续 60 秒没有键鼠输入、屏幕也没有明显变化，RE:VIEW 从第 60 秒起停计。屏保或锁屏直接暂停。每约 2 秒检查一次，恢复操作或画面变化后继续。视频、动画也可能算作活动。屏幕只在内存里做低分辨率比较，不保存图像。原始窗口记录仍由 ActivityWatch 管理。

Windows 自动启用。Mac 应用已内置空闲检测程序，从源码运行时需要 Swift 命令行工具。画面变化检测还需要 macOS 14+ 和录屏授权，无录屏权限时只看输入和锁屏。旧记录和缺少检测组件的设备沿用 ActivityWatch 的离开状态。

## 数据在哪里

以下相对路径从安装目录算起。原始记录由 ActivityWatch 独立保存，移动软件不会改变它的数据库位置。

| 数据 | 默认位置 |
| --- | --- |
| 应用、文档和窗口标题、离开状态、网页与搜索来源 | Windows 经典版 `%LOCALAPPDATA%\activitywatch\activitywatch\aw-server\`，Rust 版 `%LOCALAPPDATA%\activitywatch\aw-server-rust\`，可在 [ActivityWatch](http://127.0.0.1:5600/) 查看 |
| 计时开关与时间段 | ActivityWatch 的 `aw-watcher-re-view_` 数据桶，只写入是否计时 |
| 专注、切换、项目、趋势 | 从原始记录实时计算，无独立明细库 |
| 目标、规则、定时开关 / AI 分类缓存 / 调度状态 | `data/settings.json` / `data/labels.json` / `data/status.json` |
| 日、周、月、年报 / 服务日志 | `data/reports/*.md`（`demo-` 为示例）/ `data/server.log` |
| 模型与推送密钥 | `.env`，明文，仅保存在本机 |
| 定时截图 | 设置页手动授权后选择的文件夹，JPEG，每次最多两小时，不随登录启动 |
| 跨设备副本 | 开启 aw-sync 后位于用户主目录的 `ActivityWatchSync`，含原始记录 |

本地排除词只影响 RE:VIEW 分析。开启 AI 后会发送待分类应用名和统计汇总。推送正文含应用名和项目名。请勿把数据库、报告、密钥或截图提交到 Git。

**Mac** 原始数据在 `~/Library/Application Support/activitywatch/`。两端按[官方同步指南](https://docs.activitywatch.net/en/latest/syncing.html) 配置 Syncthing 与 aw-sync，只在一台电脑开启推送。
