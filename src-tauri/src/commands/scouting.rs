use serde::{Deserialize, Serialize};
use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use super::filesystem::game_directory;

/// codes.txt layout: the first line is the path of the match video, every other line is a JSON record.
/// Games created before 1.4.1 have no video line; their video was copied into the game folder.
pub(crate) struct CodesFile {
    pub video: Option<PathBuf>,
    pub lines: Vec<String>,
}

pub(crate) fn read_codes(game_path: &Path) -> Result<CodesFile, String> {
    let codes_file = game_path.join("codes.txt");
    if !codes_file.exists() {
        return Ok(CodesFile { video: None, lines: vec![] });
    }

    let content = std::fs::read_to_string(&codes_file)
        .map_err(|e| format!("Failed to read codes.txt: {}", e))?;
    let mut lines: Vec<String> = content
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(|line| line.to_string())
        .collect();

    let has_video_line = lines
        .first()
        .map_or(false, |line| !line.trim_start().starts_with('{'));
    let video = if has_video_line {
        Some(PathBuf::from(lines.remove(0).trim()))
    } else {
        None
    };

    Ok(CodesFile { video, lines })
}

pub(crate) fn write_codes(game_path: &Path, video: Option<&Path>, lines: &[String]) -> Result<(), String> {
    let mut content = String::new();
    if let Some(video) = video {
        content.push_str(&video.to_string_lossy());
        content.push('\n');
    }
    for line in lines {
        content.push_str(line);
        content.push('\n');
    }
    std::fs::write(game_path.join("codes.txt"), content)
        .map_err(|e| format!("Failed to write codes.txt: {}", e))
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Rally {
    #[serde(rename = "type")]
    pub rally_type: String,
    pub id: u64,
    pub start: f64,
    pub end: f64,
    pub code: String,
    pub point: String, // "left" or "right"
    #[serde(rename = "leftScore")]
    pub left_score: u32,
    #[serde(rename = "rightScore")]
    pub right_score: u32,
    pub set: u32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SetEnd {
    #[serde(rename = "type")]
    pub set_end_type: String,
    pub set: u32,
}

#[tauri::command]
pub async fn append_rally(
    app: tauri::AppHandle,
    game_path: String,
    rally: Rally,
) -> Result<(), String> {
    let codes_file = game_directory(&app, &game_path)?.join("codes.txt");
    
    let json_line = serde_json::to_string(&rally)
        .map_err(|e| format!("Failed to serialize rally: {}", e))?;

    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&codes_file)
        .map_err(|e| format!("Failed to open codes.txt: {}", e))?;

    writeln!(file, "{}", json_line)
        .map_err(|e| format!("Failed to write to codes.txt: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn append_set_end(
    app: tauri::AppHandle,
    game_path: String,
    set: u32,
) -> Result<(), String> {
    let codes_file = game_directory(&app, &game_path)?.join("codes.txt");
    
    let set_end = SetEnd {
        set_end_type: "set_end".to_string(),
        set,
    };

    let json_line = serde_json::to_string(&set_end)
        .map_err(|e| format!("Failed to serialize set end: {}", e))?;

    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&codes_file)
        .map_err(|e| format!("Failed to open codes.txt: {}", e))?;

    writeln!(file, "{}", json_line)
        .map_err(|e| format!("Failed to write to codes.txt: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn write_codes_file(app: tauri::AppHandle, game_path: String, lines: Vec<String>) -> Result<(), String> {
    let game_path = game_directory(&app, &game_path)?;
    replace_codes(&game_path, &lines)
}

fn replace_codes(game_path: &Path, lines: &[String]) -> Result<(), String> {
    let video = read_codes(game_path)?.video;
    write_codes(game_path, video.as_deref(), lines)
}

/// Returns the rally and set-end records, without the video line.
#[tauri::command]
pub async fn read_codes_file(game_path: String) -> Result<Vec<String>, String> {
    Ok(read_codes(Path::new(&game_path))?.lines)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_game_dir() -> PathBuf {
        let dir = std::env::temp_dir().join(format!("scout_trainer_test_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn video_line_is_kept_when_codes_are_rewritten() {
        let dir = temp_game_dir();
        let video = Path::new(r"D:\Videos\match.mp4");
        write_codes(&dir, Some(video), &[]).unwrap();

        let lines = vec![r#"{"type":"rally","id":1}"#.to_string()];
        replace_codes(&dir, &lines).unwrap();

        let codes = read_codes(&dir).unwrap();
        assert_eq!(codes.video.as_deref(), Some(video));
        assert_eq!(codes.lines, lines);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn legacy_codes_file_has_no_video_line() {
        let dir = temp_game_dir();
        std::fs::write(dir.join("codes.txt"), "{\"type\":\"rally\",\"id\":1}\n{\"type\":\"set_end\"}\n").unwrap();

        let codes = read_codes(&dir).unwrap();
        assert!(codes.video.is_none());
        assert_eq!(codes.lines.len(), 2);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
