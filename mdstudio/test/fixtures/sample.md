# Sample Document

A small fixture that exercises every block type the exporters support.

## Headings, emphasis and inline code

**Bold text**, *italic text*, `inline code`, and a [link](https://example.com/page).

### Tables

| Name | Role | Notes |
|---|---|---|
| Ada | Lead | Owns the parser |
| Bo | Reviewer | Checks tables |
| Cy | Docs | Writes the changelog |

### Code block

```js
function exportDoc(markdown, format) {
  return exportFile(markdown, format);
}
```

### Lists

- Bullet one
- Bullet two
- Bullet three

1. First step
2. Second step
3. Third step

### Blockquote and rule

> A quoted line from the notes.

---

## Local and remote images

![A local diagram](./diagram.png)

![Remote asset](https://images.example.com/remote-art.png)

Remote images are never downloaded: the exporter replaces them with a placeholder.
