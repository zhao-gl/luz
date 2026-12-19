pub mod commands;
pub mod core;
pub mod plugins;
pub mod state;

use state::init_state;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Prefer the OS app-data dir for the vault; state falls back to a
            // temp dir lazily if setup is skipped in any environment.
            if let Ok(dir) = app.path().app_data_dir() {
                let (vault_path, settings_file) = state::app_vault_path(&dir);
                let _ = init_state(vault_path, Some(settings_file));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::vault::list_tree,
            commands::vault::list_notes,
            commands::vault::read_note,
            commands::vault::write_note,
            commands::vault::delete_entry,
            commands::vault::rename_entry,
            commands::vault::create_note,
            commands::vault::create_folder,
            commands::vault::vault_root,
            commands::vault::set_vault_root,
            commands::editor::parse_markdown,
            commands::editor::search,
            commands::editor::backlinks,
            commands::plugins::list_plugins,
            commands::plugins::set_plugin_enabled,
            commands::plugins::plugin_contributions,
            commands::plugins::rescan_plugins,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Luz");
}
