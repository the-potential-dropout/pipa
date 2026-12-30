# pipa · 改良简谱

可编辑的**改良简谱（Modified Jianpu）**与实时**麦克风旋律识谱**工作室，默认全中文界面并支持一键切换英文（`中文 / EN`）。

## 在线访问

https://the-potential-dropout.github.io/pipa/

## 核心功能

- **改良简谱排版**：完整呈现高低八度点、减时线、增时线、附点（`·`）、升降号（`♯`/`♭`）、连音线、反复记号（`|:`, `:|`）与终止双竖线（`||`）。
- **力度、渐强渐弱与情绪提示**：
  - 力度记号：`ppp`、`pp`、`p`、`mp`、`mf`、`f`、`ff`、`fff`、`sfz`、`fp`
  - 强弱与速度变化：矢量渐强 `<` / 渐弱 `>` 楔形记号、`rit.`（渐慢）、`accel.`（渐快）、`a tempo`（回原速）、`morendo`（渐消失）
  - 速度与情绪：`Largo`、`Adagio`、`Andante`、`Moderato`、`Allegretto`、`Allegro`、`Presto`、`dolce`、`espressivo`、`cantabile`、`legato`、`staccato`、`appassionato`、`maestoso` 等，并支持**自定义任意中英文提示文字**。
  - **回放真实响应**：音频引擎在播放时会自动执行力度强弱、`cresc.`/`dim.` 渐强渐弱、`rit.`/`accel.` 速度曲线、`sfz` 重音与 `staccato` 断奏。
- **实时麦克风识谱**：开启麦克风（`M`）后使用 YIN 基频检测将旋律实时转写到简谱，支持波形图、音准指针、`转写简谱 / 校音器` 双模式、节奏对齐（`1/16` / `1/8` / `1/4`）、灵敏度与自动休止符。
- **琵琶指法与歌词行**：内置 `弹 ˊ`、`挑 ˋ`、`轮 ↻`、`滚 ※`、`扫 彡`、`拂 彳`、`摇 ～`、`泛 ○`、`揉 ⌇`、`推 ↑`、`拉 ↓` 指法记号，以及逐音可编辑歌词。
- **中英双语切换 & 宣纸/砚台主题**：右上角一键切换 **中文 / EN**，支持浅色宣纸与深色砚台主题，并内置打印/保存 PDF 样式。
- **PDF 与图片导出**：乐谱自动排成 A4 页面，可保存为一个多页 PDF，或每页一张 PNG 图片（手机上通过系统分享面板存入相册）。
- **手机优先的编辑体验**：点音符即弹出带文字标签的音符键盘（音高 / 节奏 / 表情 / 指法 / 小节），无需横向滑动；首次访问有新手引导，可在设置里重看。
- **一键转为 C 调**：点乐谱上方的“转为 C 调”，先确认旋律现在是什么调，再选择移到 C 调演奏，或保持音高、改用 1=C 记谱。可同时保留原版，在版本之间切换，并一次导出所有版本（PDF、图片、文本、JSON）。
- **给我惊喜**：四个小玩意：`知音`（一问一答，用琵琶或点数字回答）、`以琴作画`（每个音开一朵梅花，可存成图片）、`字里有歌`（把一句话变成小曲）、`加花变奏`（给当前曲子加过渡音与轮指，另存为新版本）。
- **弹琵琶**：屏幕上的四弦琵琶，手机上自动横过来。点弦弹奏、沿弦滑音、横扫扫弦，可选弹、轮、泛与强弱；录音后自动记成简谱，存为新乐谱。电脑上可按键盘 1–7。
- **内置曲谱**：茉莉花、紫竹调，以及改编成琵琶曲的俄罗斯方块、卡农、致爱丽丝、演艺人、绿袖子、生日快乐等（均为版权已过期的曲调）。
- **导入导出**：支持纯文本改良简谱（含 `[mf]`、`[<]`、`[>]`、`{Andante dolce}` 等标记）相互解析与复制、JSON 工程导入导出、浏览器本地自动保存。

## 发布说明

每次发布前，请把 `index.html` 中所有的 `?v=` 版本号加一（样式、入口脚本、import map 与恢复脚本），避免浏览器混用新旧缓存文件而导致乐谱空白。

## English Summary

An editable **Modified Jianpu** studio with a Chinese-default UI and live **`中文 / EN`** toggle, real-time YIN microphone melody transcription, piano-style dynamics (`ppp`–`fff`, `sfz`, `fp`), SVG crescendo/diminuendo hairpins (`<`, `>`), tempo & emotion prompts (`Allegro`, `Andante`, `Adagio`, `dolce`, `espressivo`, plus custom text) that are actually performed during Web Audio playback, optional pipa fingerings, lyrics, Rice Paper/Inkstone themes, JSON & text Jianpu import/export, and one-tap export to a multi-page PDF or one PNG per page.

Before each deploy, bump every `?v=` in `index.html` so browsers never mix cached files from two releases (that is what once made the notes disappear).
