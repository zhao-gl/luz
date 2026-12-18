use crate::core::vault::{NodeKind, Note, VaultNode};
use crate::state::state;
use std::path::PathBuf;

#[tauri::command]
pub fn list_tree() -> Result<Vec<VaultNode>, String> {
    state().vault.read().tree().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_notes() -> Result<Vec<Note>, String> {
    Ok(state().vault.read().list_notes())
}

#[tauri::command]
pub fn read_note(path: String) -> Result<Note, String> {
    state().vault.read().read(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_note(path: String, content: String) -> Result<Note, String> {
    let mut vault = state().vault.write();
    vault.read(&path).map_err(|e| e.to_string())?;
    vault.write(&path, &content).map_err(|e| e.to_string())
}

/// 将指定项目移入回收目录，供文件树的删除操作调用。
#[tauri::command]
pub fn trash_entry(path: String, kind: NodeKind) -> Result<(), String> {
    state().vault.write().trash(&path, kind).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn rename_entry(path: String, kind: NodeKind, name: String) -> Result<String, String> {
    state().vault.write().rename(&path, kind, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_note(path: String, content: Option<String>) -> Result<Note, String> {
    state().vault.write().create(&path, content.as_deref().unwrap_or("# 未命名笔记\n")).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_folder(path: String) -> Result<(), String> {
    let root = state().vault.read().root().to_path_buf();
    let full = root.join(&path);
    // Reject path traversal outside the vault.
    if !full.starts_with(&root) {
        return Err("invalid folder path".into());
    }
    std::fs::create_dir_all(&full).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn vault_root() -> String {
    state().vault_path.read().to_string_lossy().into_owned()
}

#[tauri::command]
pub fn set_vault_root(path: String) -> Result<String, String> {
    crate::state::set_vault_root(PathBuf::from(path))
}
