use std::fs;
use std::path::PathBuf;
use serde_json::{json, Value};
use tauri::Manager;

#[tauri::command]
pub async fn ensure_games_dir(app: tauri::AppHandle) -> Result<String, String> {
    let games_dir = get_games_dir(app).await?;
    fs::create_dir_all(&games_dir)
        .map_err(|e| format!("Failed to create games directory: {}", e))?;
    Ok(games_dir)
}

#[tauri::command]
pub async fn get_games_dir(app: tauri::AppHandle) -> Result<String, String> {
    let documents = app
        .path()
        .document_dir()
        .map_err(|e| format!("Failed to locate Documents folder: {}", e))?;
    Ok(documents
        .join("ScoutTrainer")
        .join("games")
        .to_string_lossy()
        .to_string())
}

fn scout_trainer_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let documents = app
        .path()
        .document_dir()
        .map_err(|e| format!("Failed to locate Documents folder: {}", e))?;
    Ok(documents.join("ScoutTrainer"))
}

#[tauri::command]
pub async fn get_settings_path(app: tauri::AppHandle) -> Result<String, String> {
    Ok(scout_trainer_dir(&app)?
        .join("settings.json")
        .to_string_lossy()
        .to_string())
}

#[tauri::command]
pub async fn ensure_scout_trainer_dir(app: tauri::AppHandle) -> Result<String, String> {
    let path = scout_trainer_dir(&app)?;
    fs::create_dir_all(&path)
        .map_err(|e| format!("Failed to create ScoutTrainer directory: {}", e))?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn read_settings(app: tauri::AppHandle) -> Result<Value, String> {
    ensure_scout_trainer_dir(app.clone()).await?;
    let settings_path = get_settings_path(app).await?;

    // Settings used to live in %APPDATA%\ScoutTrainer; migrate them once
    if !PathBuf::from(&settings_path).exists() {
        if let Ok(appdata) = std::env::var("APPDATA") {
            let legacy = PathBuf::from(appdata).join("ScoutTrainer").join("settings.json");
            if legacy.exists() {
                let _ = fs::copy(&legacy, &settings_path);
            }
        }
    }
    
    match fs::read_to_string(&settings_path) {
        Ok(content) => {
            serde_json::from_str(&content)
                .map_err(|e| format!("Failed to parse settings: {}", e))
        }
        Err(_) => {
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
    }
}

#[tauri::command]
pub async fn write_settings(app: tauri::AppHandle, settings: Value) -> Result<(), String> {
    ensure_scout_trainer_dir(app.clone()).await?;
    let settings_path = get_settings_path(app).await?;
    
    let json_string = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    
    fs::write(&settings_path, json_string)
        .map_err(|e| format!("Failed to write settings: {}", e))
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

