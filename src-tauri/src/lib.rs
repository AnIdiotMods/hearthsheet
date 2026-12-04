// Hearthsheet: the whole app is the web front end in ../src. The native side only opens the
// window and provides file dialogs and file access (for importing and exporting XML and fonts),
// opens web links in the browser, and on desktops installs updates from the GitHub releases.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init());
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());
    builder
        .run(tauri::generate_context!())
        .expect("error while running Hearthsheet");
}
