use serde::{Deserialize, Serialize};

/// plugin.json / manifest.json schema (v1).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub id: String,
    pub name: String,
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub author: String,
    #[serde(default = "default_min_app_version")]
    pub min_app_version: String,
    #[serde(default)]
    pub contributions: Vec<Contribution>,
}

fn default_version() -> String { "0.1.0".into() }
fn default_min_app_version() -> String { "0.1.0".into() }

/// The extension points a plugin can contribute to.
/// This enum is the contract between plugins and the host app.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Contribution {
    /// A command callable from the command palette.
    Command {
        id: String,
        title: String,
        #[serde(default)]
        shortcut: Option<String>,
    },
    /// A custom view in the right panel.
    PanelView {
        id: String,
        title: String,
        icon: String,
    },
    /// A markdown post-processor hook (name of a wasm/js module entry).
    MarkdownProcessor {
        id: String,
        entry: String,
    },
    /// A theme contribution (CSS variable overrides).
    Theme {
        id: String,
        name: String,
        entry: String,
    },
    /// A slash-command in the editor.
    SlashCommand {
        id: String,
        trigger: String,
        title: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginInfo {
    pub id: String,
    pub name: String,
    pub version: String,
    pub description: String,
    pub author: String,
    pub enabled: bool,
    pub status: PluginStatus,
    pub contributions: Vec<Contribution>,
    pub path: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PluginStatus {
    Loaded,
    Disabled,
    Error,
}
