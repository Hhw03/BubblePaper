# BubblePaper

把 PDF 拖进来，核对标题和署名，选一个课题。归档后的论文就在你自己的文件夹里，随时可以用 Finder 或资源管理器打开。

**[下载 Windows 版](https://github.com/Hhw03/BubblePaper/releases/download/v1.3.5/BubblePaper-1.3.5.exe)**　·　**[下载 macOS / Windows 离线网页版](https://github.com/Hhw03/BubblePaper/releases/download/v1.3.5/BubblePaper-1.3.5-Web.zip)**　·　[版本说明与校验值](https://github.com/Hhw03/BubblePaper/releases/tag/v1.3.5)

![在课题总览中悬停气泡、切换论文篇数，打开课题并按作者搜索](docs/bubblepaper-1.3.5-overview.gif)

BubblePaper 的名字来自首页的课题气泡图。从旧版升级时，请先退出托盘助手，把新版 EXE 放回原安装目录。新版沿用原有设置、索引、回收站和小米模型。直接打开 HTML 的老用户，可用新版页面替换原位置的 `BibblePaper.html` 或 `PaperDrop.html`，保持原文件路径和浏览器配置。

## 用自己的文件夹开始

| 平台 | 打开方式 | 本地功能 |
| --- | --- | --- |
| Windows x64 | 双击 `BubblePaper-1.3.5.exe`，使用已安装的 Edge 或 Chrome | 文件夹管理、内置中英文 OCR、桌面悬浮球、指定 PDF 阅读器 |
| macOS / Windows | 解压网页版，用桌面 Chrome 或 Edge 打开 `BubblePaper.html` | 文件夹管理、PDF 预览、署名核对、内置中英文 OCR |

点击 **选择目录**，授权读写自己的论文根目录。每个一级子文件夹就是一个课题，里面的 PDF 会显示在论文列表中。网页和识别资源都包含在下载包里，断网也可以打开。保留同一浏览器配置和网页版文件位置，方便下次继续使用已授权的目录和本机索引。

如果浏览器限制本地文件的目录功能，可在解压目录运行 `python3 start.py`（Windows 可用 `py start.py`）。它在本机地址 `127.0.0.1:47863` 提供同一个页面，终端按 Ctrl+C 即可退出。

## 从一份 PDF 到一次归档

**先看署名，再决定文件名。** 在导入窗口中可以对照页面预览与提取字段，点「查看来源」核对 PDF 文字和文件属性。选好课题后点「确认归档」，程序才会把 PDF 复制到目标文件夹。

![导入示例 PDF，查看页面署名和文件属性，选择推荐课题并确认归档](docs/bubblepaper-1.3.5-import.gif)

<details>
<summary><strong>展开动图 · 移动论文、移入回收站、恢复原文件</strong></summary>

在论文行上点右键可编辑信息或更换课题。「移入回收站」把文件移到根目录的 `.PaperDrop-Trash`。从右上角打开回收站，选择恢复位置即可取回。

![通过右键菜单移动论文，更换课题后移入回收站，再恢复到列表](docs/bubblepaper-1.3.5-organize.gif)

</details>

<details>
<summary><strong>识别不确定时，可以检查什么？</strong></summary>

- 第一作者取自页面署名行。文件属性里的 `Author` 可供对照，它有时只是导出 PDF 的软件用户名。
- 程序先检查前三页，以处理出版社封面。扫描件可用内置 OCR；重新识别支持查看前后差异，逐字段选择是否采用。
- 已归档论文可在课题或搜索结果中点「重新识别作者」。确认后更新所选作者，保留原文件名。
- 导入时会检查文件内容、DOI 和标题相似度。重复提示可展开核对。

</details>

<details>
<summary><strong>平台差异与可选的小米 OCR</strong></summary>

网页版的目录读写依赖浏览器支持目录选择与文件系统授权；macOS 请用桌面 Chrome 或 Edge。文件夹原位改名取决于浏览器能力，也可以直接在 Finder 中改名后刷新。Windows 便携版可使用同目录下已有的 `engine/` 和 `models/` 启动 llama.cpp。发布附件只包含应用和内置 OCR，使用现有小米便携包的用户可把新版 EXE 放在这两个目录旁边。

</details>

## 构建

仓库包含原生 Windows 助手、界面、PDF 识别模块及 Tesseract 的中英文数据。从仓库根目录运行：

```sh
npm install
npm run build:web
node tests/byline_layout.cjs
```

浏览器入口为 `build/BubblePaper.html`。Windows x64 原生构建需要 Python 3 和 MinGW-w64 的 `gcc`、`windres`；将两者加入 PATH 后运行 `python src/build_windows.py`。Linux x86-64 交叉构建入口为 `python3 src/build.py`。

动图使用专门生成的示例 PDF 和临时文件夹。第三方组件的许可说明见 [NOTICE.txt](NOTICE.txt)。
