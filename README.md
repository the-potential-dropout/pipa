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
- **导入导出**：支持纯文本改良简谱（含 `[mf]`、`[<]`、`[>]`、`{Andante dolce}` 等标记）相互解析与复制、JSON 工程导入导出、浏览器本地自动保存。

## English Summary

An editable **Modified Jianpu** studio with a Chinese-default UI and live **`中文 / EN`** toggle, real-time YIN microphone melody transcription, piano-style dynamics (`ppp`–`fff`, `sfz`, `fp`), SVG crescendo/diminuendo hairpins (`<`, `>`), tempo & emotion prompts (`Allegro`, `Andante`, `Adagio`, `dolce`, `espressivo`, plus custom text) that are actually performed during Web Audio playback, optional pipa fingerings, lyrics, Rice Paper/Inkstone themes, JSON & text Jianpu import/export, and print-to-PDF output.
