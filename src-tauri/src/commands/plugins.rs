use crate::plugins::PluginInfo;
use crate::state::state;
use serde_json::Value;

#[tauri::command]
pub fn list_plugins() -> Vec<PluginInfo> {
    state().plugins.read().list()
}

#[tauri::command]
pub fn set_plugin_enabled(id: String, enabled: bool) -> Option<PluginInfo> {
    let info = state().plugins.read().set_enabled(&id, enabled);
    if info.is_some() { let _ = state().plugins.read().discover(); }
    info
}

#[tauri::command]
pub fn plugin_contributions(kind: String) -> Vec<Value> {
    state().plugins.read().contributions_of(&kind)
}

#[tauri::command]
pub fn rescan_plugins() -> Vec<PluginInfo> {
    let _ = state().plugins.read().discover();
    state().plugins.read().list()
}
