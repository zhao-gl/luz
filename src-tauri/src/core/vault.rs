//! Vault = a folder of Markdown notes on disk.
//! All filesystem-heavy work happens here on the Rust side.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum VaultError {
    #[error("vault path does not exist: {0}")]
    NotFound(PathBuf),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("invalid note path")]
    InvalidPath,
}

pub type Result<T> = std::result::Result<T, VaultError>;

/// A node in the file tree sent to the UI.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultNode {
    pub id: String,
    pub name: String,
    pub path: String,
    pub kind: NodeKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<VaultNode>>,
    #[serde(default)]
    pub modified: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NodeKind {
    File,
    Folder,
}

/// A note with its raw markdown (kept in Rust, sent to UI only on demand).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub title: String,
    pub path: String,
    pub content: String,
    pub modified: i64,
    pub created: i64,
}

pub struct Vault {
    root: PathBuf,
    /// In-memory cache of note contents, keyed by relative path.
    cache: HashMap<String, Note>,
}

impl Vault {
    pub fn open(root: impl AsRef<Path>) -> Result<Self> {
        let root = root.as_ref().to_path_buf();
        if !root.exists() {
            fs::create_dir_all(&root)?;
        }
        let mut vault = Self { root, cache: HashMap::new() };
        vault.scan()?;
        if vault.cache.is_empty() {
            let _ = vault.write("00 Inbox/欢迎使用 Lumen.md", SEED_NOTE);
            let _ = vault.write("01 Projects/产品设计规范.md", SEED_PROJECT);
        }
        Ok(vault)
    }

    pub fn root(&self) -> &Path { &self.root }

    /// Recursively index all .md files into the cache.
    pub fn scan(&mut self) -> Result<()> {
        self.cache.clear();
        for entry in walkdir::WalkDir::new(&self.root)
            .into_iter()
            .filter_entry(|e| {
                let name = e.file_name().to_string_lossy();
                !name.starts_with('.') && name != "node_modules"
            })
            .filter_map(|e| e.ok())
        {
            if entry.file_type().is_file() {
                let path = entry.path();
                let is_md = path.extension().map(|e| e.eq_ignore_ascii_case("md")).unwrap_or(false);
                if !is_md { continue; }
                let rel = self.relative(path)?;
                let meta = fs::metadata(path)?;
                let modified = meta.modified()
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_secs() as i64)
                    .unwrap_or(0);
                let content = fs::read_to_string(path)?;
                let title = title_from_markdown(&content).unwrap_or_else(|| {
                    path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| rel.clone())
                });
                self.cache.insert(rel.clone(), Note {
                    id: stable_id(&rel),
                    title,
                    path: rel.clone(),
                    content,
                    modified,
                    created: modified,
                });
            }
        }
        Ok(())
    }

    pub fn tree(&self) -> Result<Vec<VaultNode>> {
        let mut roots = Vec::new();
        self.build_tree(&self.root, &mut roots)?;
        Ok(roots)
    }

    fn build_tree(&self, dir: &Path, out: &mut Vec<VaultNode>) -> Result<()> {
        let mut entries: Vec<_> = fs::read_dir(dir)?
            .filter_map(|e| e.ok())
            .collect();
        entries.sort_by_key(|e| e.file_name());

        for entry in entries {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') { continue; }
            let ft = entry.file_type()?;
            if ft.is_dir() {
                let rel = self.relative(&path)?;
                let mut children = Vec::new();
                self.build_tree(&path, &mut children)?;
                out.push(VaultNode {
                    id: stable_id(&rel),
                    name,
                    path: rel,
                    kind: NodeKind::Folder,
                    children: Some(children),
                    modified: 0,
                });
            } else if ft.is_file() && path.extension().map(|e| e.eq_ignore_ascii_case("md")).unwrap_or(false) {
                let rel = self.relative(&path)?;
                let note = self.cache.get(&rel);
                out.push(VaultNode {
                    id: stable_id(&rel),
                    name: note.map(|n| n.title.clone()).unwrap_or(name),
                    path: rel,
                    kind: NodeKind::File,
                    children: None,
                    modified: note.map(|n| n.modified).unwrap_or(0),
                });
            }
        }
        // folders first, then files
        out.sort_by(|a, b| match (a.kind, b.kind) {
            (NodeKind::Folder, NodeKind::File) => std::cmp::Ordering::Less,
            (NodeKind::File, NodeKind::Folder) => std::cmp::Ordering::Greater,
            _ => a.name.cmp(&b.name),
        });
        Ok(())
    }

    pub fn list_notes(&self) -> Vec<Note> {
        let mut notes: Vec<Note> = self.cache.values().cloned().collect();
        notes.sort_by(|a, b| b.modified.cmp(&a.modified));
        notes
    }

    pub fn read(&self, rel: &str) -> Result<Note> {
        self.cache.get(rel).cloned().ok_or(VaultError::InvalidPath)
    }

    /// Write a note to disk and refresh the cache entry.
    pub fn write(&mut self, rel: &str, content: &str) -> Result<Note> {
        let full = self.resolve(rel)?;
        if let Some(parent) = full.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(&full, content)?;
        let meta = fs::metadata(&full)?;
        let modified = meta.modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs() as i64)
            .unwrap_or(0);
        let title = title_from_markdown(content)
            .unwrap_or_else(|| Path::new(rel).file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| rel.to_string()));
        let note = Note {
            id: stable_id(rel), title, path: rel.to_string(),
            content: content.to_string(), modified, created: modified,
        };
        self.cache.insert(rel.to_string(), note.clone());
        Ok(note)
    }

    pub fn create(&mut self, rel: &str, content: &str) -> Result<Note> {
        let full = self.resolve(rel)?;
        if full.exists() { return Err(VaultError::InvalidPath); }
        self.write(rel, content)
    }

    fn relative(&self, path: &Path) -> Result<String> {
        path.strip_prefix(&self.root)
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .map_err(|_| VaultError::InvalidPath)
    }

    fn resolve(&self, rel: &str) -> Result<PathBuf> {
        let candidate = self.root.join(rel);
        let normalized = candidate.canonicalize().unwrap_or(candidate);
        if !normalized.starts_with(&self.root) { return Err(VaultError::InvalidPath); }
        Ok(normalized)
    }
}

fn stable_id(path: &str) -> String {
    // FNV-1a, deterministic across runs
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in path.bytes() {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", hash)
}

const SEED_NOTE: &str = "# 欢迎使用 Lumen\n\n本地优先的 Markdown 笔记工具。左侧文件树管理笔记，右侧面板查看大纲与双链。\n\n## 快速开始\n\n- 点击正文进入编辑，停止输入后自动保存\n- `⌘ K` 打开命令面板\n- 在设置里切换 Island / 经典布局与明暗主题\n\n> 所有内容都是纯 `.md` 文件，存放在你自己的 Vault 目录中。\n";

const SEED_PROJECT: &str = "# 产品设计规范\n\n记录时足够轻，整理时足够强。\n\n## 核心原则\n\n1. 本地优先，数据属于你\n2. 键盘可达一切\n3. 计算密集型任务交给 Rust\n\n## 下一步\n\n接入 [[欢迎使用 Lumen]] 中的双链与图谱。\n";

fn title_from_markdown(content: &str) -> Option<String> {
    for line in content.lines() {
        let t = line.trim();
        if let Some(rest) = t.strip_prefix("# ") {
            let title = rest.trim().to_string();
            if !title.is_empty() { return Some(title); }
        }
    }
    None
}
