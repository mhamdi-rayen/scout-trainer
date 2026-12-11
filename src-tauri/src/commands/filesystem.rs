use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use serde::{de::DeserializeOwned, Serialize};
use serde_json::{json, Value};
use tauri::Manager;

pub(crate) fn data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let documents = app
        .path()
        .document_dir()
        .map_err(|e| format!("Failed to locate Documents folder: {e}"))?;
    Ok(documents.join("ScoutTrainer"))
}

pub(crate) fn initialize_storage(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let root = data_dir(app)?;
    for folder in ["games", "highlights", "exports"] {
        let directory = root.join(folder);
        fs::create_dir_all(&directory)
            .map_err(|e| format!("Failed to create {}: {e}", directory.display()))?;
    }
    Ok(root)
}

pub(crate) fn cache_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path().app_cache_dir()
        .map(|path| path.join("cache"))
        .map_err(|e| format!("Failed to locate Windows application cache: {e}"))
}

pub(crate) fn initialize_cache(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let root = cache_dir(app)?;
    for folder in ["webview", "tmp"] {
        let directory = root.join(folder);
        fs::create_dir_all(&directory)
            .map_err(|e| format!("Failed to create {}: {e}", directory.display()))?;
    }
    Ok(root)
}

pub(super) fn ensure_json_file<T: Serialize>(path: &Path, default: &T) -> Result<(), String> {
    let content = serde_json::to_string_pretty(default)
        .map_err(|e| format!("Failed to serialize initial data: {e}"))?;
    match fs::OpenOptions::new().write(true).create_new(true).open(path) {
        Ok(mut file) => file.write_all(content.as_bytes())
            .map_err(|e| format!("Failed to initialize {}: {e}", path.display())),
        Err(error) if error.kind() == ErrorKind::AlreadyExists => Ok(()),
        Err(error) => Err(format!("Failed to create {}: {error}", path.display())),
    }
}

pub(super) fn read_json<T: DeserializeOwned + Default>(path: &Path) -> Result<T, String> {
    match fs::read_to_string(path) {
        Ok(content) => serde_json::from_str(&content)
            .map_err(|e| format!("Failed to parse {}: {e}", path.display())),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(T::default()),
        Err(error) => Err(format!("Failed to read {}: {error}", path.display())),
    }
}

pub(super) fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let content = serde_json::to_string_pretty(value)
        .map_err(|e| format!("Failed to serialize data: {e}"))?;
    let parent = path.parent().ok_or("Invalid data file path")?;
    fs::create_dir_all(parent)
        .map_err(|e| format!("Failed to create {}: {e}", parent.display()))?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, content)
        .map_err(|e| format!("Failed to write {}: {e}", temporary.display()))?;
    fs::rename(&temporary, path).map_err(|e| format!("Failed to save {}: {e}", path.display()))
}

pub(super) fn validate_game_directory(games_dir: &Path, game_path: &Path) -> Result<(), String> {
    let root = games_dir.canonicalize()
        .map_err(|e| format!("Failed to locate games directory: {e}"))?;
    let path = game_path.canonicalize()
        .map_err(|e| format!("Failed to locate game: {e}"))?;
    if path.parent() != Some(root.as_path()) || !path.is_dir() {
        return Err("Games must be directly inside Documents\\ScoutTrainer\\games".into());
    }
    Ok(())
}

pub(super) fn game_directory(app: &tauri::AppHandle, game_path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(game_path);
    validate_game_directory(&data_dir(app)?.join("games"), &path)?;
    Ok(path)
}

pub(super) fn validate_games_root(app: &tauri::AppHandle, directory: &Path) -> Result<(), String> {
    let requested = directory.canonicalize()
        .map_err(|e| format!("Failed to locate games directory: {e}"))?;
    let root = data_dir(app)?.join("games").canonicalize()
        .map_err(|e| format!("Failed to locate games directory: {e}"))?;
    if requested != root {
        return Err("Games must be stored inside Documents\\ScoutTrainer\\games".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn ensure_games_dir(app: tauri::AppHandle) -> Result<String, String> {
    let games_dir = get_games_dir(app).await?;
    fs::create_dir_all(&games_dir)
        .map_err(|e| format!("Failed to create games directory: {}", e))?;
    Ok(games_dir)
}

#[tauri::command]
pub async fn get_games_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?
        .join("games")
        .to_string_lossy()
        .to_string())
}

#[tauri::command]
pub async fn get_settings_path(app: tauri::AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?
        .join("settings.json")
        .to_string_lossy()
        .to_string())
}

#[tauri::command]
pub async fn ensure_scout_trainer_dir(app: tauri::AppHandle) -> Result<String, String> {
    let path = data_dir(&app)?;
    fs::create_dir_all(&path)
        .map_err(|e| format!("Failed to create ScoutTrainer directory: {}", e))?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn read_settings(app: tauri::AppHandle) -> Result<Value, String> {
    read_settings_file(&data_dir(&app)?.join("settings.json"))
}

fn read_settings_file(path: &Path) -> Result<Value, String> {
    match fs::read_to_string(path) {
        Ok(content) => {
            serde_json::from_str(&content)
                .map_err(|e| format!("Failed to parse settings: {}", e))
        }
        Err(error) if error.kind() == ErrorKind::NotFound => {
            // Return default settings if file doesn't exist
            Ok(json!({
                "keyboardConfig": {
                    "mappings": [
                        { "source": "a", "action": "insert", "value": "K" },
                        { "source": "z", "action": "insert", "value": "S" },
                        { "source": "e", "action": "insert", "value": "R" },
                        { "source": "q", "action": "insert", "value": "L" }
                    ],
                    "leftPTKey": null,
                    "rightPTKey": null
                }
            }))
        }
        Err(error) => Err(format!("Failed to read {}: {error}", path.display())),
    }
}

#[tauri::command]
pub async fn write_settings(app: tauri::AppHandle, settings: Value) -> Result<(), String> {
    write_json(&data_dir(&app)?.join("settings.json"), &settings)
}

#[tauri::command]
pub async fn list_game_files(game_path: String) -> Result<Vec<String>, String> {
    let path = PathBuf::from(&game_path);
    let mut files = Vec::new();

    match fs::read_dir(&path) {
        Ok(entries) => {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    if let Some(file_name) = path.file_name().and_then(|n| n.to_str()) {
                        files.push(file_name.to_string());
                    }
                }
            }
        }
        Err(e) => return Err(format!("Failed to read game directory: {}", e)),
    }

    Ok(files)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_default_only_when_missing_and_round_trip_in_storage() {
        let directory = std::env::temp_dir().join(format!("scout-settings-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&directory).unwrap();
        let path = directory.join("settings.json");
        assert!(read_settings_file(&path).unwrap()["keyboardConfig"]["mappings"].is_array());
        let settings = json!({"keyboardConfig": {"leftPTKey": "f"}});
        write_json(&path, &settings).unwrap();
        assert_eq!(read_settings_file(&path).unwrap(), settings);
        fs::write(&path, "{broken").unwrap();
        assert!(read_settings_file(&path).is_err());
        assert!(read_settings_file(&directory).is_err());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn game_writes_reject_root_nested_folders_and_external_games() {
        let directory = std::env::temp_dir().join(format!("scout-storage-test-{}", uuid::Uuid::new_v4()));
        let games = directory.join("games");
        let game = games.join("game");
        let nested = game.join("nested");
        let external = directory.join("external");
        fs::create_dir_all(&nested).unwrap();
        fs::create_dir_all(&external).unwrap();
        assert!(validate_game_directory(&games, &game).is_ok());
        assert!(validate_game_directory(&games, &games).is_err());
        assert!(validate_game_directory(&games, &nested).is_err());
        assert!(validate_game_directory(&games, &external).is_err());
        fs::remove_dir_all(directory).unwrap();
    }
}
