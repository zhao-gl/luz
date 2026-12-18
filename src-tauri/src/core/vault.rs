//! Vault = a folder of Markdown notes on disk.
//! All filesystem-heavy work happens here on the Rust side.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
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
        if vault.cache.is_empty() && !vault.root.join(".lumen/trash").exists() {
        let _ = vault.write("00 Inbox/欢迎使用 Luz.md", SEED_NOTE);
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
        let title = title_from_markdown(content);
        let mut target_rel = rel.to_string();
        if let Some(title) = title.as_deref() {
            let safe: String = title.trim().chars().map(|ch| if "/\\:*?\"<>|".contains(ch) { '_' } else { ch }).collect();
            if !safe.is_empty() {
                let old = Path::new(rel);
                let parent = old.parent().unwrap_or_else(|| Path::new(""));
                let desired = parent.join(format!("{safe}.md")).to_string_lossy().replace('\\', "/");
                if desired != rel {
                    let source = self.resolve(rel)?;
                    let destination = self.resolve(&desired)?;
                    if destination.exists() { return Err(VaultError::InvalidPath); }
                    fs::rename(&source, &destination)?;
                    target_rel = desired;
                }
            }
        }
        let full = self.resolve(&target_rel)?;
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
        let title = title.unwrap_or_else(|| Path::new(&target_rel).file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| target_rel.clone()));
        let note = Note {
            id: stable_id(&target_rel), title, path: target_rel.clone(),
            content: content.to_string(), modified, created: modified,
        };
        self.cache.remove(rel);
        self.cache.insert(target_rel, note.clone());
        Ok(note)
    }

    /// 重命名库内文件或目录，并同步更新笔记标题和缓存路径。
    pub fn rename(&mut self, rel: &str, kind: NodeKind, name: &str) -> Result<String> {
        let name = name.trim();
        if name.is_empty() || name == "." || name == ".." || name.chars().any(|ch| "/\\:*?\"<>|".contains(ch)) {
            return Err(VaultError::InvalidPath);
        }
        let path = Path::new(rel);
        if rel.is_empty() || path.components().any(|part| !matches!(part, Component::Normal(_))) {
            return Err(VaultError::InvalidPath);
        }
        let source = self.resolve(rel)?;
        let metadata = fs::symlink_metadata(&source)?;
        let valid_kind = match kind {
            NodeKind::File => metadata.is_file() && source.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("md")),
            NodeKind::Folder => metadata.is_dir(),
        };
        if !valid_kind { return Err(VaultError::InvalidPath); }
        let basename = if kind == NodeKind::File { name.strip_suffix(".md").or_else(|| name.strip_suffix(".MD")).unwrap_or(name) } else { name };
        let parent = path.parent().unwrap_or_else(|| Path::new(""));
        let next_rel = parent.join(if kind == NodeKind::File { format!("{basename}.md") } else { basename.to_string() }).to_string_lossy().replace('\\', "/");
        if next_rel == rel { return Ok(next_rel); }
        let destination = self.resolve(&next_rel)?;
        if destination.exists() { return Err(VaultError::InvalidPath); }
        if kind == NodeKind::File {
            let note = self.cache.get(rel).cloned().ok_or(VaultError::InvalidPath)?;
            let updated = if let Some(line) = note.content.lines().find(|line| line.trim_start().starts_with("# ")) {
                note.content.replacen(line, &format!("# {basename}"), 1)
            } else { format!("# {basename}\n\n{}", note.content) };
            fs::rename(&source, &destination)?;
            self.cache.remove(rel);
            self.write(&next_rel, &updated)?;
        } else {
            fs::rename(&source, &destination)?;
            let affected: Vec<_> = self.cache.keys().filter(|key| key.starts_with(&format!("{rel}/"))).cloned().collect();
            for old in affected {
                if let Some(mut note) = self.cache.remove(&old) {
                    let new = format!("{next_rel}{}", &old[rel.len()..]);
                    note.path = new.clone();
                    note.id = stable_id(&new);
                    self.cache.insert(new, note);
                }
            }
        }
        Ok(next_rel)
    }

    pub fn create(&mut self, rel: &str, content: &str) -> Result<Note> {
        let full = self.resolve(rel)?;
        if full.exists() { return Err(VaultError::InvalidPath); }
        self.write(rel, content)
    }

    /// 将笔记或文件夹移入库内的回收目录，并移除受影响的缓存项。
    pub fn trash(&mut self, rel: &str, kind: NodeKind) -> Result<()> {
        let path = Path::new(rel);
        if rel.is_empty() || rel.contains('\\') || path.components().any(|part| {
            !matches!(part, Component::Normal(name) if !name.to_string_lossy().starts_with('.'))
        }) {
            return Err(VaultError::InvalidPath);
        }
        let root = self.root.canonicalize()?;
        let source = root.join(path);
        let metadata = fs::symlink_metadata(&source)?;
        let valid_kind = match kind {
            NodeKind::File => metadata.is_file() && source.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("md")),
            NodeKind::Folder => metadata.is_dir(),
        };
        if !valid_kind || !source.starts_with(&root) {
            return Err(VaultError::InvalidPath);
        }

        let mut trash = root;
        for name in [".lumen", "trash"] {
            trash.push(name);
            match fs::create_dir(&trash) {
                Ok(()) => {},
                Err(err) if err.kind() == std::io::ErrorKind::AlreadyExists => {},
                Err(err) => return Err(err.into()),
            }
            if !fs::symlink_metadata(&trash)?.is_dir() || trash.canonicalize()? != trash {
                return Err(VaultError::InvalidPath);
            }
        }

        let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default().as_nanos();
        let batch = trash.join(stamp.to_string());
        let destination = batch.join(path);
        fs::create_dir(&batch)?;
        if let Err(err) = fs::create_dir_all(destination.parent().ok_or(VaultError::InvalidPath)?)
            .and_then(|_| fs::rename(&source, &destination)) {
            let _ = fs::remove_dir_all(&batch);
            return Err(err.into());
        }
        self.cache.retain(|key, _| key != rel && !(kind == NodeKind::Folder && Path::new(key).starts_with(path)));
        Ok(())
    }

    fn relative(&self, path: &Path) -> Result<String> {
        path.strip_prefix(&self.root)
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .map_err(|_| VaultError::InvalidPath)
    }

    /// 在库根目录下解析笔记路径，并检查已存在的每级目录。
    fn resolve(&self, rel: &str) -> Result<PathBuf> {
        let root = self.root.canonicalize()?;
        let mut candidate = root.clone();
        for part in Path::new(rel).components() {
            let Component::Normal(name) = part else { return Err(VaultError::InvalidPath); };
            candidate.push(name);
            match fs::symlink_metadata(&candidate) {
                Ok(_) => {
                    candidate = candidate.canonicalize()?;
                    if !candidate.starts_with(&root) { return Err(VaultError::InvalidPath); }
                }
                Err(err) if err.kind() == std::io::ErrorKind::NotFound => {},
                Err(err) => return Err(err.into()),
            }
        }
        if candidate == root { return Err(VaultError::InvalidPath); }
        Ok(candidate)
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

const SEED_NOTE: &str = "# 欢迎使用 Luz\n\n本地优先的 Markdown 笔记工具。左侧文件树管理笔记，右侧面板查看大纲与双链。\n\n## 快速开始\n\n- 点击正文进入编辑，停止输入后自动保存\n- `⌘ K` 打开命令面板\n- 在设置里切换 Island / 经典布局与明暗主题\n\n> 所有内容都是纯 `.md` 文件，存放在你自己的 Vault 目录中。\n";

const SEED_PROJECT: &str = "# 产品设计规范\n\n记录时足够轻，整理时足够强。\n\n## 核心原则\n\n1. 本地优先，数据属于你\n2. 键盘可达一切\n3. 计算密集型任务交给 Rust\n\n## 下一步\n\n接入 [[欢迎使用 Luz]] 中的双链与图谱。\n";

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
