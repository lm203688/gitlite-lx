# CJK Rendering Fixture

This fixture exists to verify that CJK glyphs survive the DOCX and EPUB
pipelines. It is a test input only and is never shipped as listing content.

## Paragraph

中文段落：MDStudio 将本地图片内嵌，远程图片替换为占位符，且不联网。

日本語の段落です。한국어 문단입니다。

## Table

| 项目 | 说明 |
|---|---|
| 标题 | 保留层级 |
| 表格 | 保留边框与对齐 |

## Code

```
console.log('CJK fixture renders without a network call')
```
