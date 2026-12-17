use crate::core::markdown::{render_markdown, MarkdownConfig, RenderedNote};
use crate::core::search::{search_notes, SearchResult};
use crate::state::state;

#[tauri::command]
pub fn parse_markdown(content: String, config: Option<MarkdownConfig>) -> RenderedNote {
    render_markdown(&content, &config.unwrap_or_default())
}

#[tauri::command]
pub fn search(query: String, limit: Option<usize>) -> SearchResult {
    search_notes(&*state().vault.read(), &query, limit.unwrap_or(30))
}

#[tauri::command]
pub fn backlinks(title: String) -> Vec<serde_json::Value> {
    let vault = state().vault.read();
    let mut out = Vec::new();
    for note in vault.list_notes() {
        let hits = crate::core::markdown::extract_wikilinks(&note.content);
        if hits.iter().any(|h| h.eq_ignore_ascii_case(&title)) {
            out.push(serde_json::json!({
                "path": note.path,
                "title": note.title,
                "preview": note.content.chars().take(120).collect::<String>(),
            }));
        }
    }
    out
}
