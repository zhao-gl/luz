/** 移除渲染结果中的脚本标签，保护本地 Markdown 预览内容。 */
export function sanitizeMarkdownHtml(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "");
}
