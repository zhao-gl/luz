use crate::core::vault::Vault;
use crate::plugins::PluginManager;
use parking_lot::RwLock;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

pub struct AppState {
    pub vault: RwLock<Vault>,
    pub plugins: RwLock<PluginManager>,
    pub vault_path: RwLock<PathBuf>,
    settings_file: Option<PathBuf>,
}

impl AppState {
    fn new(vault_path: PathBuf, settings_file: Option<PathBuf>) -> Result<Self, Box<dyn std::error::Error>> {
        let vault = Vault::open(&vault_path)?;
        let plugins = PluginManager::new(&vault_path);
        Ok(Self {
            vault: RwLock::new(vault),
            plugins: RwLock::new(plugins),
            vault_path: RwLock::new(vault_path),
            settings_file,
        })
    }
}

/// Lazily-initialized global state. Initialized on first IPC call, so it does
/// not depend on Tauri's `setup()` timing (robust for both dev and bundled runs).
static STATE: OnceLock<AppState> = OnceLock::new();

pub fn init_state(vault_path: PathBuf, settings_file: Option<PathBuf>) -> Result<(), Box<dyn std::error::Error>> {
    let state = AppState::new(vault_path, settings_file)?;
    STATE.set(state).map_err(|_| "state already initialized")?;
    Ok(())
}

pub fn state() -> &'static AppState {
    STATE.get_or_init(|| {
        let path = std::env::temp_dir().join("lumen-vault-fallback");
        AppState::new(path, None).expect("failed to initialize vault state")
    })
}

/// Resolve the persisted vault path (settings.json in the app data dir).
/// Returns (vault_path, settings_file_path).
pub fn app_vault_path(app_data_dir: &Path) -> (PathBuf, PathBuf) {
    let settings_file = app_data_dir.join("settings.json");
    let vault_path = std::fs::read_to_string(&settings_file)
        .ok()
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .and_then(|v| v.get("vaultPath").and_then(|p| p.as_str()).map(PathBuf::from))
        .unwrap_or_else(|| app_data_dir.join("vault"));
    (vault_path, settings_file)
}

/// Switch the active vault directory, persist the choice, and reset plugins.
pub fn set_vault_root(path: PathBuf) -> Result<String, String> {
    let vault = Vault::open(&path).map_err(|e| e.to_string())?;
    let st = state();
    *st.vault.write() = vault;
    *st.plugins.write() = PluginManager::new(&path);
    *st.vault_path.write() = path.clone();

    if let Some(settings_file) = &st.settings_file {
        if let Some(parent) = settings_file.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let json = serde_json::json!({ "vaultPath": path.to_string_lossy() });
        let _ = std::fs::write(settings_file, serde_json::to_string_pretty(&json).unwrap_or_default());
    }
    Ok(path.to_string_lossy().into_owned())
}
