// Noda desktop shell. Maps stay local: no telemetry, no accounts. The only network call is the
// update check against the project's GitHub releases when the app opens.
use std::sync::Mutex;
#[cfg(any(target_os = "macos", target_os = "ios"))]
use tauri::{Emitter, Manager};

/// Map files Noda was asked to open (double-clicked in Finder/Explorer, or passed on the command line)
/// before the window was ready to take them.
#[derive(Default)]
struct Pending(Mutex<Vec<String>>);

fn is_map(p: &str) -> bool {
    let l = p.to_lowercase();
    l.ends_with(".noda") || l.ends_with(".json")
}

/// The window asks for these once it has loaded; later opens arrive as an "open-map" event.
#[tauri::command]
fn take_opened_files(pending: tauri::State<Pending>) -> Vec<String> {
    std::mem::take(&mut *pending.0.lock().unwrap())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Windows and Linux pass a double-clicked file as an argument.
    let from_args: Vec<String> = std::env::args().skip(1).filter(|a| is_map(a)).collect();

    let builder = tauri::Builder::default()
        .manage(Pending(Mutex::new(from_args)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![take_opened_files]);
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build());
    builder
        .build(tauri::generate_context!())
        .expect("error while running Noda")
        .run(|_app, _event| {
            // macOS hands over double-clicked files as an event instead.
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            if let tauri::RunEvent::Opened { urls } = &_event {
                let paths: Vec<String> = urls
                    .iter()
                    .filter_map(|u| u.to_file_path().ok())
                    .map(|p| p.to_string_lossy().to_string())
                    .filter(|p| is_map(p))
                    .collect();
                if paths.is_empty() {
                    return;
                }
                _app.state::<Pending>().0.lock().unwrap().extend(paths.clone());
                let _ = _app.emit("open-map", paths);
                if let Some(w) = _app.get_webview_window("main") {
                    let _ = w.set_focus();
                }
            }
        });
}
