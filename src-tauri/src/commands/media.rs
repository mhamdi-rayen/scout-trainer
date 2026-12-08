use std::fs;
use std::path::PathBuf;

#[tauri::command]
pub async fn read_video_file(video_path: String) -> Result<Vec<u8>, String> {
    let path = PathBuf::from(&video_path);
    
    if !path.exists() {
        return Err(format!("Video file not found: {}", video_path));
    }

    fs::read(&path)
        .map_err(|e| format!("Failed to read video file: {}", e))
}
