//! Full-text search over notes. Implemented in Rust so large vaults don't
//! block the UI. Uses a case-insensitive substring match with context snippets.
//! (Swap for Tantivy later without changing the IPC contract.)

use serde::{Deserialize, Serialize};
use super::vault::{Note, Vault};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub path: String,
    pub title: String,
    pub snippet: String,
    pub score: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub query: String,
    pub total: usize,
    pub hits: Vec<SearchHit>,
}

pub fn search_notes(vault: &Vault, query: &str, limit: usize) -> SearchResult {
    let q = query.trim();
    if q.is_empty() {
        return SearchResult { query: query.to_string(), total: 0, hits: vec![] };
    }
    let lower = q.to_lowercase();
    let mut hits: Vec<SearchHit> = vault.list_notes()
        .into_iter()
        .filter_map(|note| score_note(&note, &lower))
        .collect();
    hits.sort_by(|a, b| b.score.cmp(&a.score).then(a.title.cmp(&b.title)));
    let total = hits.len();
    hits.truncate(limit);
    SearchResult { query: query.to_string(), total, hits }
}

fn score_note(note: &Note, lower_query: &str) -> Option<SearchHit> {
    let content_lower = note.content.to_lowercase();
    let title_lower = note.title.to_lowercase();
    let in_title = title_lower.contains(lower_query);
    let occurrences = content_lower.matches(lower_query).count();
    if !in_title && occurrences == 0 { return None; }

    let snippet = build_snippet(&note.content, lower_query);
    let score = occurrences + if in_title { 10 } else { 0 };
    Some(SearchHit {
        path: note.path.clone(),
        title: note.title.clone(),
        snippet,
        score,
    })
}

fn build_snippet(content: &str, lower_query: &str) -> String {
    let flat: String = content.split_whitespace().collect::<Vec<_>>().join(" ");
    let lower_flat = flat.to_lowercase();
    if let Some(pos) = lower_flat.find(lower_query) {
        // Snap byte offsets to valid UTF-8 char boundaries (CJK is multi-byte).
        let mut start = pos.saturating_sub(40);
        while start > 0 && !flat.is_char_boundary(start) { start -= 1; }
        let mut end = (pos + lower_query.len() + 80).min(flat.len());
        while end < flat.len() && !flat.is_char_boundary(end) { end += 1; }
        let mut s = String::new();
        if start > 0 { s.push('…'); }
        s.push_str(&flat[start..end]);
        if end < flat.len() { s.push('…'); }
        s
    } else {
        flat.chars().take(120).collect()
    }
}
