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

/// Restart after an update. On macOS, reopen the app bundle through Launch Services once this
/// copy has quit, the same way the Dock or Finder would. Restarting the program file directly makes
/// the Dock treat the new copy as a different app and show a second Noda icon.
#[tauri::command]
fn relaunch_app(app: tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if let Ok(exe) = std::env::current_exe() {
            // .../Noda.app/Contents/MacOS/noda -> .../Noda.app
            if let Some(bundle) = exe.ancestors().nth(3) {
                if bundle.extension().map(|e| e == "app").unwrap_or(false) {
                    let spawned = std::process::Command::new("/bin/sh")
                        .arg("-c")
                        .arg(r#"while kill -0 "$0" 2>/dev/null; do sleep 0.2; done; open "$1""#)
                        .arg(std::process::id().to_string())
                        .arg(bundle)
                        .spawn();
                    if spawned.is_ok() {
                        app.exit(0);
                        return;
                    }
                }
            }
        }
    }
    app.restart();
}

/// Noda's icon in the Dock or the taskbar while it's open. Any name but "light" puts back the one it came with.
#[tauri::command]
fn set_icon(app: tauri::AppHandle, icon: String) -> Result<(), String> {
    let light = icon == "light";
    #[cfg(target_os = "macos")]
    {
        app.run_on_main_thread(move || {
            use objc2::{AllocAnyThread, MainThreadMarker};
            use objc2_app_kit::{NSApplication, NSImage};
            use objc2_foundation::NSData;
            let Some(main) = MainThreadMarker::new() else { return };
            let image = if light {
                NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(include_bytes!("../icons/choices/light.png")))
            } else if cfg!(debug_assertions) {
                // a test copy isn't a proper app, so it has no icon of its own to go back to: macOS would show a plain block
                #[cfg(debug_assertions)]
                let blue = NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(include_bytes!("../icons/source/noda-icon-mac.png")));
                #[cfg(not(debug_assertions))]
                let blue = None;
                blue
            } else {
                None
            };
            unsafe { NSApplication::sharedApplication(main).setApplicationIconImage(image.as_deref()) };
        })
        .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        use tauri::Manager;
        let image = if light { Some(tauri::include_image!("icons/choices/light.png")) } else { app.default_window_icon().cloned() };
        if let Some(image) = image {
            for w in app.webview_windows().values() {
                w.set_icon(image.clone()).map_err(|e| e.to_string())?;
            }
        }
        Ok(())
    }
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
        .invoke_handler(tauri::generate_handler![take_opened_files, relaunch_app, set_icon])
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
