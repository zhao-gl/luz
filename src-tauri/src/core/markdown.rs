//! Markdown -> HTML rendering and wiki-link extraction.
//! Parsing runs in Rust so the UI thread never blocks on large documents.

use pulldown_cmark::{html, Event, HeadingLevel, Options, Parser, Tag, TagEnd};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarkdownConfig {
    pub gfm: bool,
    pub wikilinks: bool,
    pub highlight: bool,
}

impl Default for MarkdownConfig {
    fn default() -> Self {
        Self { gfm: true, wikilinks: true, highlight: true }
    }
}

/// Result of parsing a note, sent to the UI.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderedNote {
    pub html: String,
    pub headings: Vec<Heading>,
    pub links: Vec<String>,
    pub word_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Heading {
    pub level: u8,
    pub text: String,
    pub anchor: String,
}

/// Render markdown to HTML and collect structure in one pass.
pub fn render_markdown(input: &str, config: &MarkdownConfig) -> RenderedNote {
    let mut opts = Options::empty();
    if config.gfm {
        opts.insert(Options::ENABLE_TABLES);
        opts.insert(Options::ENABLE_STRIKETHROUGH);
        opts.insert(Options::ENABLE_TASKLISTS);
    }

    let source = if config.wikilinks { expand_wikilinks(input) } else { input.to_string() };

    let mut headings = Vec::new();
    let mut heading_text = String::new();
    let mut heading_level = 1u8;
    let mut in_heading = false;
    let mut heading_index = 0usize;

    let parser = Parser::new_ext(&source, opts).map(|event| {
        match event {
            Event::Start(Tag::Heading { level, .. }) => {
                in_heading = true;
                heading_text.clear();
                heading_level = heading_level_value(level);
                let anchor = format!("h{}", heading_index);
                Event::Start(Tag::Heading {
                    level,
                    id: Some(anchor.into()),
                    classes: vec![],
                    attrs: vec![],
                })
            }
            Event::End(TagEnd::Heading(_)) => {
                if in_heading {
                    let text = heading_text.trim().to_string();
                    let anchor = format!("h{}", heading_index);
                    heading_index += 1;
                    headings.push(Heading { level: heading_level, text, anchor });
                    in_heading = false;
                }
                let level = match heading_level {
                    1 => HeadingLevel::H1,
                    2 => HeadingLevel::H2,
                    3 => HeadingLevel::H3,
                    4 => HeadingLevel::H4,
                    5 => HeadingLevel::H5,
                    _ => HeadingLevel::H6,
                };
                Event::End(TagEnd::Heading(level))
            }
            Event::Text(t) if in_heading => {
                heading_text.push_str(&t);
                Event::Text(t)
            }
            other => other,
        }
    });

    let mut html_out = String::new();
    html::push_html(&mut html_out, parser);

    RenderedNote {
        html: html_out,
        headings,
        links: extract_wikilinks(input),
        word_count: count_words(input),
    }
}

fn heading_level_value(level: HeadingLevel) -> u8 {
    match level {
        HeadingLevel::H1 => 1, HeadingLevel::H2 => 2, HeadingLevel::H3 => 3,
        HeadingLevel::H4 => 4, HeadingLevel::H5 => 5, HeadingLevel::H6 => 6,
    }
}

/// Convert [[Wiki Link]] into a markdown link with a custom class marker.
fn expand_wikilinks(input: &str) -> String {
    re_wikilink().replace_all(input, |caps: &regex::Captures| {
        let target = caps.get(1).map(|m| m.as_str()).unwrap_or("").trim();
        let label = caps.get(2).map(|m| m.as_str()).unwrap_or(target).trim();
        format!("[{}](wiki://{})", label, target.replace(' ', "%20"))
    }).into_owned()
}

pub fn extract_wikilinks(input: &str) -> Vec<String> {
    let mut out = Vec::new();
    for caps in re_wikilink().captures_iter(input) {
        if let Some(m) = caps.get(1) {
            let t = m.as_str().trim().to_string();
            if !t.is_empty() && !out.contains(&t) { out.push(t); }
        }
    }
    out
}

fn count_words(input: &str) -> usize {
    // CJK characters count as one word each; latin words split on whitespace.
    let cjk = input.chars().filter(|c| is_cjk(*c)).count();
    let latin: Vec<&str> = input
        .split(|c: char| c.is_whitespace() || is_cjk(c))
        .filter(|s| !s.is_empty())
        .collect();
    cjk + latin.len()
}

fn is_cjk(c: char) -> bool {
    matches!(c, '\u{4E00}'..='\u{9FFF}' | '\u{3400}'..='\u{4DBF}' | '\u{3040}'..='\u{30FF}' | '\u{AC00}'..='\u{D7AF}')
}

fn re_wikilink() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]").unwrap())
}
