# dsh-git-workbench

在 DeepSeek Harness（DSH）中使用的 **Git 工作台插件**：查看改动、比较差异、提交与推送、管理分支和历史，并在同一面板里浏览仓库的 `.github` 配置。

本地 Git 优先。离线时，改动、Diff、提交、历史与 `.github` 工作台仍可使用；GitHub 在线信息是可选增强，不是前提。

## 功能

- **改动与 Diff**：在侧栏查看并筛选改动，暂存、取消暂存或全部暂存；工作区和提交中的文件都可查看并排或内联 Diff，以及增删行统计。
- **提交**：消息框、蓝色 ✓ 提交按钮与 `...` 更多菜单；支持普通提交、`提交并推送`、Amend、最近 60 条提交历史及提交详情。
- **分支与远程**：创建、切换分支；获取、拉取、推送；底部状态栏显示当前分支、领先/落后计数以及「同步更改」或「发布分支」。
- **`.github` 工作台**：识别 Actions 工作流、Issue 模板、PR 模板、`CODEOWNERS`、`dependabot.yml`、FUNDING 等文件；展示触发器、Jobs、模板信息，并可查看带行号的原始内容。
- **GitHub 在线**：只读显示仓库简介、Stars、Forks、最近 Actions 运行，以及开放的 Pull Requests 和 Issues。结果缓存 60 秒，刷新失败时回退到上次缓存并说明原因。

界面沿用 DSH 的主题与布局，专注于常用的 Git 操作。

## 快速开始

需要可用的 Git，以及支持本地 bundle 插件的 DSH 桌面端。

1. 下载或克隆本仓库。
2. 在 DSH 的插件管理中添加 `dsh-git-workbench` 目录并启用（不同版本的入口可能不同）。
3. 打开一个工作区，点击左侧活动栏的 **源代码管理**。插件会自动跟随当前 DSH 会话的仓库目录；非 Git 目录会显示提示，不会崩溃。

## 提交、推送与同步

- **提交**：点击蓝色 ✓（或按 `Ctrl+Enter`）只创建本地提交，不会自动上传。
- **提交并推送**：在 `...` 菜单中。已有上游时执行普通 `git push`；没有上游时推送当前分支并设置 upstream。Amend 模式下该项禁用。若本地提交成功但推送失败，界面会明确提示并保留本地提交。
- **同步更改**：分支有上游时显示在底部状态栏。点击并确认后先执行 `git pull --ff-only`，再执行 `git push`。本地与上游各有独立提交（已分叉）时会拒绝继续，不自动 rebase、merge，也不强制推送。
- **发布分支**：当前分支没有上游、但仓库配置了远程时，状态栏提供首次发布（`git push --set-upstream`）；优先使用 `origin`，没有时选择第一个远程。
- **获取 / 拉取 / 推送**：也可以从状态栏的分支菜单单独执行。推送、拉取、发布和同步都需要明确确认；获取只刷新远程引用。

远程操作全部调用本机 `git`，使用你已有的 SSH 或 credential helper。后端不保存远程密码，并关闭了终端凭据提示（`GIT_TERMINAL_PROMPT=0`）；网络命令 120 秒超时。如果凭据管理器或 SSH 需要人工交互，操作可能失败或超时，请先在终端确认 `git fetch` / `git push` 可用。

## 提交身份

通常直接使用本机的 `user.name`、`user.email` 以及签名等 Git 设置（包括 `commit.gpgsign`），不会覆盖已有配置。

如果 Git 无法确定提交者姓名或邮箱，提交会被拦下并弹出「需要 Git 提交身份」，此时尚未创建任何提交。填写后按原流程继续；插件不会猜测或冒用其他身份。

- **仅本次提交（默认）**：身份只通过本次 `git -c user.name=… -c user.email=… commit` 传入，不写入配置文件。
- **保存到当前仓库**：只有主动勾选「同时保存到当前仓库的本地 Git 配置（.git/config）」才会写入该仓库的 `user.name` / `user.email`，不会修改全局配置。
- **普通提交**：填写身份同时作为作者和提交者；**Amend** 保留原提交作者，填写身份作为新的提交者。
- 姓名和邮箱是提交元数据，推送后会公开到远程仓库。请填写愿意公开的值，或使用 GitHub 提供的 `noreply` 邮箱。

## `.github` 工作台

点击欢迎页的「打开 .github 工作台」，或使用侧栏的 `.github` 入口。文件只在本机读取和解析，不执行工作流或模板。

内置解析器面向常见的 GitHub YAML 写法，不是完整的 YAML 1.2 实现；源码预览只截取文首部分，大文件或二进制文件会提示限制。被禁用的 `.yml.disabled` 文件不会视为有效工作流。

## GitHub 在线（可选）

公共仓库可直接使用 GitHub 匿名 API，速率限额较低。需要更高限额或访问私有仓库时，可配置令牌：

- 位置：`$DSH_HOME/plugin-data/github-panel.json`，默认 `~/.dsh/plugin-data/github-panel.json`（与 DSH GitHub 面板共用本机令牌文件）。
- 格式：`{"token":"<YOUR_GITHUB_TOKEN>"}`。将尖括号占位符替换为你的令牌。

令牌只由本机 DSH 主进程读取，用于向所配置的 GitHub REST 地址发送只读查询，不会嵌入插件源码或返回前端；界面只显示「已认证 / 未认证」。该文件已列入 `.gitignore`，请勿把真实令牌写入源码、README、Issue 或截图，也不要强制提交它。Git 推送、拉取仍使用本机 Git 自己的凭据，与这个 API 令牌无关。

需要通过代理或测试服务器访问兼容的 GitHub REST API 时，可设置 `DSH_GITHUB_API_BASE`，默认值为 `https://api.github.com`。

## 与 DSH Agent 的关系

插件只提供源代码管理界面及其后端 RPC，**不会向 DSH 的 Agent 注册 Git 工具**。提交、推送、同步等操作只能由你在插件界面中触发，Agent 不会因此自动获得这些能力。

## 开发与测试

需要 Node.js 20+ 与 Git。本项目在 Windows 和 DSH 桌面端开发、验证，其他平台尚未验证。

```bash
npm run build   # 将 style.css 嵌入 client.js 的 STYLES 常量
npm run check   # 检查 index.js / client.js 语法并运行 test/*.test.mjs
```

- `index.js` 是主进程插件，负责 Git 命令、GitHub REST 查询以及供界面调用的 `/rq-feng-git-workbench/api` RPC；`client.js` 是界面 bundle，`cordis.patch.yml`、`locale/` 与 `icon.svg` 是 DSH 插件元数据。
- `style.css` 是样式的唯一源文件。修改后运行 `npm run build`，不要手动编辑 `client.js` 里内嵌的 `STYLES`。
- `npm run check` 使用临时本地 Git 仓库和 mock HTTP，不访问真实用户仓库或外网。覆盖状态、Diff、暂存与提交、分支与历史、`.github` 解析、远程发布/同步与部分失败，以及身份缺失回退和 GitHub 在线降级。

## 已知边界

- 这是面向常用暂存、提交、分支和远程同步的轻量面板，不是完整 Git GUI：不提供 rebase、cherry-pick、交互式历史编辑、stash 管理、冲突合并编辑器或强制推送；常规推送也不支持临时选择其他远程。
- 「放弃更改」会先确认，但无法从界面撤销；它只处理未暂存的已跟踪改动，不会删除未跟踪文件。
- **Amend** 会替换最近一次提交并生成新的哈希。旧提交对象仍可能从 reflog 找回，但不要修订已经推送并共享的提交；本插件不会自动强制推送重写后的历史。
- 界面停留在源代码管理面板时，切换 DSH 面板再回来会保留当前视图；刷新 DSH 后回到源代码管理欢迎页。

## 许可

[MIT License](LICENSE)
