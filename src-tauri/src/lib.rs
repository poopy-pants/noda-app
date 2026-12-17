// Noda desktop shell. Maps stay local: no telemetry, no accounts. The only network call is the
// update check against the project's GitHub releases when the app opens.
use std::sync::Mutex;
use tauri::Emitter;
#[cfg(any(target_os = "macos", target_os = "ios"))]
use tauri::Manager;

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

/// The Mac menu bar: the usual app, Edit, View and Window menus, plus a File menu whose
/// choices are sent to the window as a "menu" event (the window does the work).
/// Built on every platform so it is checked everywhere, but only set on macOS.
#[allow(dead_code)]
fn mac_menu<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> tauri::Result<tauri::menu::Menu<R>> {
    use tauri::menu::{AboutMetadata, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
    let item = |id: &str, text: &str, accel: Option<&str>| {
        let b = MenuItemBuilder::with_id(id, text);
        match accel {
            Some(a) => b.accelerator(a).build(app),
            None => b.build(app),
        }
    };
    let noda = SubmenuBuilder::new(app, "Noda")
        .about(Some(AboutMetadata::default()))
        .separator()
        .item(&item("settings", "Settings…", Some("CmdOrCtrl+,"))?)
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit()
        .build()?;
    let file = SubmenuBuilder::new(app, "File")
        .item(&item("new", "New Map…", Some("CmdOrCtrl+N"))?)
        .item(&item("open", "Open…", Some("CmdOrCtrl+O"))?)
        .separator()
        .item(&item("save", "Save", Some("CmdOrCtrl+S"))?)
        .item(&item("save-as", "Save As…", Some("CmdOrCtrl+Shift+S"))?)
        .separator()
        .item(&item("export-png", "Export as PNG", Some("CmdOrCtrl+E"))?)
        .item(&item("export-svg", "Export as SVG", None)?)
        .item(&item("export-md", "Export as Markdown", None)?)
        .separator()
        .close_window()
        .build()?;
    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let view = SubmenuBuilder::new(app, "View").fullscreen().build()?;
    let window = SubmenuBuilder::new(app, "Window").minimize().maximize().build()?;
    MenuBuilder::new(app).items(&[&noda, &file, &edit, &view, &window]).build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Windows and Linux pass a double-clicked file as an argument.
    let from_args: Vec<String> = std::env::args().skip(1).filter(|a| is_map(a)).collect();

    let builder = tauri::Builder::default()
        .manage(Pending(Mutex::new(from_args)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![take_opened_files])
        .setup(|_app| {
            #[cfg(target_os = "macos")]
            {
                let menu = mac_menu(_app.handle())?;
                _app.set_menu(menu)?;
            }
            Ok(())
        })
        .on_menu_event(|app, event| {
            // Built-in items (copy, paste, quit…) are handled by the system; ours go to the window.
            let _ = app.emit("menu", event.id().0.clone());
        });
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
