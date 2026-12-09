use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use chrono::Local;
use uuid::Uuid;

use super::scouting::{read_codes, write_codes};

const VIDEO_EXTENSIONS: [&str; 6] = ["mp4", "mkv", "avi", "mov", "flv", "wmv"];

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GameInfo {
    pub id: String,
    pub name: String,
    pub timestamp: String,
    pub created_at: i64,
    pub path: PathBuf,
    pub video_path: Option<PathBuf>,
    pub video_found: bool,
}

/// Games created before 1.4.1 keep a copy of the video inside the game folder.
fn find_legacy_video(game_path: &Path) -> Option<PathBuf> {
    fs::read_dir(game_path).ok()?.flatten().map(|e| e.path()).find(|p| {
        p.extension()
            .and_then(|ext| ext.to_str())
            .map_or(false, |ext| VIDEO_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
    })
}

fn read_game_info(game_path: &Path) -> Result<GameInfo, String> {
    let dir_name = game_path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Invalid game folder format".to_string())?;

    // Folder name: {timestamp}_{uuid}_{game_name}
    let parts: Vec<&str> = dir_name.splitn(3, '_').collect();
    if parts.len() < 3 {
        return Err("Invalid game folder format".to_string());
    }

    let video_path = read_codes(game_path)?
        .video
        .or_else(|| find_legacy_video(game_path));
    let video_found = video_path.as_ref().map_or(false, |p| p.is_file());

    Ok(GameInfo {
        id: dir_name.to_string(),
        name: parts[2].to_string(),
        timestamp: parts[0].to_string(),
        created_at: Local::now().timestamp(),
        path: game_path.to_path_buf(),
        video_path,
        video_found,
    })
}

#[tauri::command]
pub async fn list_games(games_dir: String) -> Result<Vec<GameInfo>, String> {
    let path = PathBuf::from(&games_dir);
    if !path.exists() {
        return Ok(vec![]);
    }

    let entries = fs::read_dir(&path)
        .map_err(|e| format!("Failed to read games directory: {}", e))?;
    let mut games: Vec<GameInfo> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_dir())
        .filter_map(|path| read_game_info(&path).ok())
        .collect();

    // Sort by timestamp descending (most recent first)
    games.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
    Ok(games)
}

#[tauri::command]
pub async fn create_game(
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

    let video_path = PathBuf::from(&video_source);
    if !video_path.is_file() {
        return Err("Video file does not exist".to_string());
    }

    // Generate timestamp and UUID
    let timestamp = Local::now().format("%Y%m%d%H%M%S").to_string();
    let uuid = Uuid::new_v4().to_string().replace("-", "")[..8].to_string();
    let folder_name = format!("{}_{}_{}", timestamp, uuid, sanitized_name);

    let game_path = PathBuf::from(&games_dir).join(&folder_name);
    fs::create_dir_all(&game_path)
        .map_err(|e| format!("Failed to create game folder: {}", e))?;

    // The video stays where it is; codes.txt only remembers its path
    write_codes(&game_path, Some(&video_path), &[])?;

    read_game_info(&game_path)
}

#[tauri::command]
pub async fn open_game(game_path: String) -> Result<GameInfo, String> {
    read_game_info(Path::new(&game_path))
}

/// Points a game at a new video location, keeping all its codes.
#[tauri::command]
pub async fn set_game_video(game_path: String, video_path: String) -> Result<GameInfo, String> {
    let game_path = PathBuf::from(&game_path);
    let video_path = PathBuf::from(&video_path);
    if !video_path.is_file() {
        return Err("Video file does not exist".to_string());
    }

    let codes = read_codes(&game_path)?;
    write_codes(&game_path, Some(&video_path), &codes.lines)?;
    read_game_info(&game_path)
}

#[tauri::command]
pub async fn delete_game(game_path: String) -> Result<(), String> {
    let path = PathBuf::from(&game_path);
    fs::remove_dir_all(&path)
        .map_err(|e| format!("Failed to delete game: {}", e))
}
