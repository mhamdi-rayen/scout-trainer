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

/// Opens helper.pdf (installed next to the exe, or at the repo root in dev) with the default PDF viewer.
#[tauri::command]
pub fn open_helper() -> Result<(), String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("helper.pdf"));
        }
    }
    candidates.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join("helper.pdf"));

    let pdf = candidates
        .into_iter()
        .find(|p| p.exists())
        .ok_or_else(|| "helper.pdf was not found".to_string())?;
    let pdf = pdf.canonicalize().map_err(|e| e.to_string())?;
    let pdf = pdf.to_string_lossy().trim_start_matches(r"\\?\").to_string();

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &pdf])
            .creation_flags(0x0800_0000)
            .spawn()
            .map_err(|e| format!("Failed to open helper.pdf: {}", e))?;
    }
    #[cfg(not(windows))]
    {
        std::process::Command::new("xdg-open")
            .arg(&pdf)
            .spawn()
            .map_err(|e| format!("Failed to open helper.pdf: {}", e))?;
    }
    Ok(())
}
