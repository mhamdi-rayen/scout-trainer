use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use chrono::Local;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

const COPY_PROGRESS_EVENT: &str = "create-game-progress";
const COPY_BUFFER_SIZE: usize = 4 * 1024 * 1024;

#[derive(Debug, Serialize, Clone)]
struct CopyProgress {
    copied: u64,
    total: u64,
}

fn copy_with_progress(app: &AppHandle, src: &Path, dest: &Path) -> std::io::Result<()> {
    let mut reader = fs::File::open(src)?;
    let total = reader.metadata()?.len();
    let mut writer = fs::File::create(dest)?;
    let mut buffer = vec![0u8; COPY_BUFFER_SIZE];
    let mut copied: u64 = 0;
    let mut last_percent: u64 = u64::MAX;

    let _ = app.emit(COPY_PROGRESS_EVENT, CopyProgress { copied, total });
    loop {
        let read = reader.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        writer.write_all(&buffer[..read])?;
        copied += read as u64;

        // Only emit when the whole percentage changes to avoid flooding the UI
        let percent = if total == 0 { 100 } else { copied * 100 / total };
        if percent != last_percent {
            last_percent = percent;
            let _ = app.emit(COPY_PROGRESS_EVENT, CopyProgress { copied, total });
        }
    }
    writer.flush()?;
    let _ = app.emit(COPY_PROGRESS_EVENT, CopyProgress { copied: total, total });
    Ok(())
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GameInfo {
    pub id: String,
    pub name: String,
    pub timestamp: String,
    pub created_at: i64,
    pub path: PathBuf,
    pub video_path: Option<PathBuf>,
}

#[tauri::command]
pub async fn list_games(games_dir: String) -> Result<Vec<GameInfo>, String> {
    let path = PathBuf::from(&games_dir);
    if !path.exists() {
        return Ok(vec![]);
    }

    let mut games = Vec::new();
    
    match fs::read_dir(&path) {
        Ok(entries) => {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    if let Some(dir_name) = path.file_name().and_then(|n| n.to_str()) {
                        // Parse: {timestamp}_{uuid}_{game_name}
                        let parts: Vec<&str> = dir_name.splitn(3, '_').collect();
                        if parts.len() >= 3 {
                            let timestamp = parts[0].to_string();
                            let name = parts[2].to_string();
                            let created_at = Local::now().timestamp();
                            
                            // Find video file
                            let video_path = fs::read_dir(&path)
                                .ok()
                                .and_then(|entries| {
                                    entries
                                        .flatten()
                                        .find(|e| {
                                            if let Some(file_name) = e.path().file_name() {
                                                if let Some(name_str) = file_name.to_str() {
                                                    return name_str.ends_with(".mp4") 
                                                        || name_str.ends_with(".mkv")
                                                        || name_str.ends_with(".avi")
                                                        || name_str.ends_with(".mov")
                                                        || name_str.ends_with(".flv")
                                                        || name_str.ends_with(".wmv");
                                                }
                                            }
                                            false
                                        })
                                        .map(|e| e.path())
                                });
                            
                            games.push(GameInfo {
                                id: dir_name.to_string(),
                                name,
                                timestamp,
                                created_at,
                                path: path.clone(),
                                video_path,
                            });
                        }
                    }
                }
            }
        }
        Err(e) => return Err(format!("Failed to read games directory: {}", e)),
    }

    // Sort by timestamp descending (most recent first)
    games.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
    Ok(games)
}

#[tauri::command]
pub async fn create_game(
    app: AppHandle,
    games_dir: String,
    game_name: String,
    video_source: String,
) -> Result<GameInfo, String> {
    // Sanitize game name: keep only alphanumeric
    let sanitized_name = game_name
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect::<String>();

    if sanitized_name.is_empty() {
        return Err("Game name must contain at least one alphanumeric character".to_string());
    }

    // Generate timestamp and UUID
    let timestamp = Local::now().format("%Y%m%d%H%M%S").to_string();
    let uuid = Uuid::new_v4().to_string().replace("-", "")[..8].to_string();
    let folder_name = format!("{}_{}_{}",timestamp, uuid, sanitized_name);

    let games_path = PathBuf::from(&games_dir);
    fs::create_dir_all(&games_path)
        .map_err(|e| format!("Failed to create games directory: {}", e))?;

    let game_path = games_path.join(&folder_name);
    fs::create_dir_all(&game_path)
        .map_err(|e| format!("Failed to create game folder: {}", e))?;

    // Copy video file
    let video_path = PathBuf::from(&video_source);
    if !video_path.exists() {
        return Err("Video file does not exist".to_string());
    }

    let dest_video = game_path.join(video_path.file_name().unwrap());
    let (src, dest) = (video_path.clone(), dest_video.clone());
    tauri::async_runtime::spawn_blocking(move || copy_with_progress(&app, &src, &dest))
        .await
        .map_err(|e| format!("Failed to copy video: {}", e))?
        .map_err(|e| format!("Failed to copy video: {}", e))?;

    // Create empty codes.txt
    let codes_file = game_path.join("codes.txt");
    fs::write(&codes_file, "")
        .map_err(|e| format!("Failed to create codes.txt: {}", e))?;

    let created_at = Local::now().timestamp();

    Ok(GameInfo {
        id: folder_name,
        name: sanitized_name,
        timestamp,
        created_at,
        path: game_path.clone(),
        video_path: Some(dest_video),
    })
}

#[tauri::command]
pub async fn open_game(game_path: String) -> Result<GameInfo, String> {
    let path = PathBuf::from(&game_path);
    
    if let Some(dir_name) = path.file_name().and_then(|n| n.to_str()) {
        let parts: Vec<&str> = dir_name.splitn(3, '_').collect();
        if parts.len() >= 3 {
            let timestamp = parts[0].to_string();
            let name = parts[2].to_string();
            let created_at = Local::now().timestamp();
            
            // Find video file
            let video_path = fs::read_dir(&path)
                .ok()
                .and_then(|entries| {
                    entries
                        .flatten()
                        .find(|e| {
                            if let Some(file_name) = e.path().file_name() {
                                if let Some(name_str) = file_name.to_str() {
                                    return name_str.ends_with(".mp4") 
                                        || name_str.ends_with(".mkv")
                                        || name_str.ends_with(".avi")
                                        || name_str.ends_with(".mov")
                                        || name_str.ends_with(".flv")
                                        || name_str.ends_with(".wmv");
                                }
                            }
                            false
                        })
                        .map(|e| e.path())
                });
            
            return Ok(GameInfo {
                id: dir_name.to_string(),
                name,
                timestamp,
                created_at,
                path: path.clone(),
                video_path,
            });
        }
    }

    Err("Invalid game folder format".to_string())
}

#[tauri::command]
pub async fn delete_game(game_path: String) -> Result<(), String> {
    let path = PathBuf::from(&game_path);
    fs::remove_dir_all(&path)
        .map_err(|e| format!("Failed to delete game: {}", e))
}
