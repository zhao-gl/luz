//! Discovers and manages plugins. No plugin code is executed yet — this is the
//! reserved scaffold: discovery, manifest parsing, enable/disable state and a
//! hook registry the future runtime (WASM) will plug into.

use super::manifest::{Manifest, PluginInfo, PluginStatus};
use parking_lot::RwLock;
use serde_json;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

pub struct PluginManager {
    plugins_dir: PathBuf,
    /// enabled plugin ids, persisted to <plugins>/enabled.json
    enabled: RwLock<HashSet<String>>,
    discovered: RwLock<HashMap<String, PluginInfo>>,
}

impl PluginManager {
    pub fn new(vault_root: impl AsRef<Path>) -> Self {
        let dir = vault_root.as_ref().join(".lumen").join("plugins");
        let mut enabled = HashSet::new();
        if let Ok(data) = fs::read_to_string(dir.join("enabled.json")) {
            if let Ok(list) = serde_json::from_str::<Vec<String>>(&data) {
                enabled.extend(list);
            }
        }
        let mgr = Self {
            plugins_dir: dir,
            enabled: RwLock::new(enabled),
            discovered: RwLock::new(HashMap::new()),
        };
        if let Err(e) = mgr.discover() {
            tracing::warn!("plugin discovery failed: {}", e);
        }
        mgr
    }

    /// Scan .lumen/plugins/*/manifest.json and build the registry.
    pub fn discover(&self) -> std::io::Result<()> {
        self.discovered.write().clear();
        if !self.plugins_dir.exists() {
            fs::create_dir_all(&self.plugins_dir)?;
            self.scaffold_example();
            return Ok(());
        }
        for entry in fs::read_dir(&self.plugins_dir)? {
            let entry = entry?;
            if !entry.file_type()?.is_dir() { continue; }
            let dir = entry.path();
            let manifest_path = dir.join("manifest.json");
            if !manifest_path.exists() { continue; }
            let data = match fs::read_to_string(&manifest_path) {
                Ok(d) => d,
                Err(_) => continue,
            };
            let manifest: Manifest = match serde_json::from_str(&data) {
                Ok(m) => m,
                Err(e) => {
                    tracing::warn!("invalid manifest in {:?}: {}", dir, e);
                    continue;
                }
            };
            let enabled = self.enabled.read().contains(&manifest.id);
            let info = PluginInfo {
                id: manifest.id.clone(),
                name: manifest.name,
                version: manifest.version,
                description: manifest.description,
                author: manifest.author,
                enabled,
                status: if enabled { PluginStatus::Loaded } else { PluginStatus::Disabled },
                contributions: manifest.contributions,
                path: dir.to_string_lossy().replace('\\', "/"),
            };
            self.discovered.write().insert(manifest.id, info);
        }
        Ok(())
    }

    pub fn list(&self) -> Vec<PluginInfo> {
        let mut list: Vec<PluginInfo> = self.discovered.read().values().cloned().collect();
        list.sort_by(|a, b| a.name.cmp(&b.name));
        list
    }

    pub fn set_enabled(&self, id: &str, enabled: bool) -> Option<PluginInfo> {
        let mut discovered = self.discovered.write();
        let info = discovered.get_mut(id)?;
        info.enabled = enabled;
        info.status = if enabled { PluginStatus::Loaded } else { PluginStatus::Disabled };

        let mut set = self.enabled.write();
        if enabled { set.insert(id.to_string()); } else { set.remove(id); }
        let _ = self.persist_enabled(&set);
        Some(info.clone())
    }

    /// All contributions from enabled plugins of a given kind (by serde tag).
    pub fn contributions_of(&self, kind: &str) -> Vec<serde_json::Value> {
        let discovered = self.discovered.read();
        let mut out = Vec::new();
        for info in discovered.values().filter(|p| p.enabled) {
            for c in &info.contributions {
                if let Ok(v) = serde_json::to_value(c) {
                    if v.get("type").and_then(|t| t.as_str()) == Some(kind) {
                        out.push(v);
                    }
                }
            }
        }
        out
    }

    fn persist_enabled(&self, set: &HashSet<String>) -> std::io::Result<()> {
        let mut vec: Vec<String> = set.iter().cloned().collect();
        vec.sort();
        fs::create_dir_all(&self.plugins_dir)?;
        fs::write(self.plugins_dir.join("enabled.json"), serde_json::to_string_pretty(&vec).unwrap())
    }

    /// Drop in an example plugin folder so users see the extension format.
    fn scaffold_example(&self) {
        let example = self.plugins_dir.join("lumen.example.hello");
        let _ = fs::create_dir_all(&example);
        let manifest = serde_json::json!({
            "id": "lumen.example.hello",
            "name": "Hello Lumen (示例)",
            "version": "0.1.0",
            "description": "演示插件结构：向命令面板贡献一个命令。",
            "author": "Lumen",
            "minAppVersion": "0.1.0",
            "contributions": [
                { "type": "command", "id": "hello.world", "title": "Hello World", "shortcut": "" }
            ]
        });
        let _ = fs::write(example.join("manifest.json"), serde_json::to_string_pretty(&manifest).unwrap());
    }
}
