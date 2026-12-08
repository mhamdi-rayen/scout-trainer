use serde::{Deserialize, Serialize};
use std::fs::OpenOptions;
use std::io::Write;
use std::path::PathBuf;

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
    game_path: String,
    rally: Rally,
) -> Result<(), String> {
    let codes_file = PathBuf::from(&game_path).join("codes.txt");
    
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
    game_path: String,
    set: u32,
) -> Result<(), String> {
    let codes_file = PathBuf::from(&game_path).join("codes.txt");
    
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
pub async fn write_codes_file(game_path: String, lines: Vec<String>) -> Result<(), String> {
    let codes_file = PathBuf::from(&game_path).join("codes.txt");
    let mut content = lines.join("\n");
    if !content.is_empty() {
        content.push('\n');
    }
    std::fs::write(&codes_file, content)
        .map_err(|e| format!("Failed to write codes.txt: {}", e))
}

#[tauri::command]
pub async fn read_codes_file(game_path: String) -> Result<Vec<String>, String> {
    let codes_file = PathBuf::from(&game_path).join("codes.txt");
    
    if !codes_file.exists() {
        return Ok(vec![]);
    }

    let content = std::fs::read_to_string(&codes_file)
        .map_err(|e| format!("Failed to read codes.txt: {}", e))?;

    Ok(content
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(|line| line.to_string())
        .collect())
}
