use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use chrono::{Local, NaiveDateTime};
use uuid::Uuid;

use super::scouting::{read_codes, write_codes};
use super::highlights::{ffmpeg_path, new_command};
use super::management::{current_season, selected_season, Season};
use super::filesystem::{get_games_dir, game_directory, read_json, validate_game_directory, validate_games_root, write_json};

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
    pub game_date: Option<String>,
    pub season_id: Option<String>,
    pub season_name: Option<String>,
    pub scout_type: String,
    pub videos: Vec<PathBuf>,
    pub video_durations: Vec<f64>,
    pub format: Option<GameFormat>,
    pub coding_type: String,
}

/// Snapshot of the rules a game was created with; later changes to the format list never alter it.
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GameFormat {
    pub id: String,
    pub name: String,
    pub sets: u32,
    pub points_per_set: u32,
    pub deciding_set_points: u32,
    pub min_difference: u32,
    pub sets_to_win: u32,
}

impl GameFormat {
    fn validate(&self) -> Result<(), String> {
        if self.name.trim().is_empty() {
            return Err("The game format needs a name".into());
        }
        if self.sets == 0 || self.points_per_set == 0 || self.deciding_set_points == 0 || self.min_difference == 0 {
            return Err("Sets, points and difference must be at least 1".into());
        }
        if self.sets_to_win == 0 || self.sets_to_win > self.sets {
            return Err("Sets to win must be between 1 and the number of sets".into());
        }
        Ok(())
    }
}

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GameMetadata {
    game_date: Option<String>,
    season_id: Option<String>,
    season_name: Option<String>,
    scout_type: Option<String>,
    videos: Option<Vec<PathBuf>>,
    video_durations: Option<Vec<f64>>,
    format: Option<GameFormat>,
    coding_type: Option<String>,
    display_name: Option<String>,
    #[serde(flatten)]
    extra: serde_json::Map<String, serde_json::Value>,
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
    read_game_info_with_season(game_path, None)
}

fn read_game_info_with_season(game_path: &Path, initial_season: Option<&Season>) -> Result<GameInfo, String> {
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
    let metadata_path = game_path.join("game-metadata.json");
    let mut metadata: GameMetadata = read_json(&metadata_path)?;
    let created = NaiveDateTime::parse_from_str(parts[0], "%Y%m%d%H%M%S")
        .map_err(|e| format!("Invalid game creation timestamp: {e}"))?
        .and_local_timezone(Local).earliest()
        .ok_or("Invalid local game creation time")?;

    if metadata.season_id.as_deref().map_or(true, |id| id.trim().is_empty()) {
        if let Some(season) = initial_season {
            metadata.season_id = Some(season.id.clone());
            metadata.season_name = Some(season.name.clone());
            write_json(&metadata_path, &metadata)
                .map_err(|e| format!("Failed to attach game to season {}: {e}", season.name))?;
        }
    }

    let scout_type = metadata.scout_type.clone().unwrap_or_else(|| "Video Scout".into());
    let manual = scout_type == "Manual Scout" || scout_type == "Live Scout";
    let videos: Vec<PathBuf> = match metadata.videos.clone().filter(|v| !v.is_empty()) {
        Some(list) => list,
        None => video_path.iter().cloned().collect(),
    };
    let video_found = manual || (!videos.is_empty() && videos.iter().all(|p| p.is_file()));
    let video_durations = metadata.video_durations.clone().unwrap_or_default();

    Ok(GameInfo {
        id: dir_name.to_string(),
        name: metadata.display_name.clone().filter(|n| !n.trim().is_empty()).unwrap_or_else(|| parts[2].to_string()),
        timestamp: parts[0].to_string(),
        created_at: created.timestamp(),
        path: game_path.to_path_buf(),
        video_path: videos.first().cloned().or(video_path),
        video_found,
        game_date: metadata.game_date,
        season_id: metadata.season_id,
        season_name: metadata.season_name,
        scout_type,
        videos,
        video_durations,
        format: metadata.format,
        coding_type: metadata.coding_type.unwrap_or_else(|| "Basic".into()),
    })
}

#[tauri::command]
pub async fn list_games(app: tauri::AppHandle, games_dir: String) -> Result<Vec<GameInfo>, String> {
    let path = PathBuf::from(&games_dir);
    if !path.exists() {
        return Ok(vec![]);
    }
    validate_games_root(&app, &path)?;
    let season = selected_season(&app)?;

    let entries = fs::read_dir(&path)
        .map_err(|e| format!("Failed to read games directory: {}", e))?;
    let mut games = Vec::new();
    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read game directory entry: {e}"))?;
        let game_path = entry.path();
        if !game_path.is_dir() {
            continue;
        }
        let name = entry.file_name();
        let name = name.to_string_lossy();
        let parts: Vec<_> = name.splitn(3, '_').collect();
        if parts.len() != 3 || parts[0].len() != 14 || !parts[0].chars().all(|c| c.is_ascii_digit()) {
            continue;
        }
        validate_game_directory(&path, &game_path)?;
        games.push(read_game_info_with_season(&game_path, season.as_ref())
            .map_err(|e| format!("Failed to read {}: {e}", game_path.display()))?);
    }

    // Sort by timestamp descending (most recent first)
    games.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
    Ok(games)
}

#[tauri::command]
pub async fn create_game(
    app: tauri::AppHandle,
    games_dir: String,
    game_name: String,
    scout_type: String,
    video_sources: Vec<String>,
    video_durations: Vec<f64>,
    game_date: String,
    format: GameFormat,
    coding_type: String,
) -> Result<GameInfo, String> {
    validate_games_root(&app, Path::new(&games_dir))?;
    format.validate()?;
    if coding_type != "Basic" && coding_type != "Professional" {
        return Err(format!("Unknown coding type: {coding_type}"));
    }
    let season = current_season(&app)?;
    NaiveDateTime::parse_from_str(&game_date, "%Y-%m-%dT%H:%M")
        .map_err(|_| "Game date must be a valid local date and time".to_string())?;
    // The folder name stays filesystem-safe; the typed name is kept as-is in the metadata.
    let display_name = game_name.trim().to_string();
    if display_name.is_empty() {
        return Err("Game name cannot be empty".to_string());
    }
    let mut sanitized_name = display_name
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect::<String>();
    if sanitized_name.is_empty() {
        sanitized_name = "game".to_string();
    }

    let videos: Vec<PathBuf> = match scout_type.as_str() {
        "Video Scout" => {
            if video_sources.is_empty() {
                return Err("Select at least one video file".to_string());
            }
            if video_durations.len() != video_sources.len() {
                return Err("Every video needs a known duration".to_string());
            }
            video_sources.iter().map(PathBuf::from).collect()
        }
        "Live Scout" => vec![],
        other => return Err(format!("Unknown game type: {other}")),
    };
    if let Some(missing) = videos.iter().find(|p| !p.is_file()) {
        return Err(format!("Video file does not exist: {}", missing.display()));
    }

    // Generate timestamp and UUID
    let timestamp = Local::now().format("%Y%m%d%H%M%S").to_string();
    let uuid = Uuid::new_v4().to_string().replace("-", "")[..8].to_string();
    let folder_name = format!("{}_{}_{}", timestamp, uuid, sanitized_name);

    let game_path = PathBuf::from(&games_dir).join(&folder_name);
    fs::create_dir(&game_path)
        .map_err(|e| format!("Failed to create game folder: {}", e))?;

    // The videos stay where they are; codes.txt only remembers the first path
    let durations = if videos.is_empty() { vec![] } else { video_durations };
    let result = initialize_game(&game_path, &scout_type, &videos, &durations, &season, Some(game_date), Some(format), &coding_type)
        .and_then(|_| {
            let metadata_path = game_path.join("game-metadata.json");
            let mut metadata: GameMetadata = read_json(&metadata_path)?;
            metadata.display_name = Some(display_name);
            write_json(&metadata_path, &metadata)
        });
    if let Err(error) = result {
        fs::remove_dir_all(&game_path)
            .map_err(|cleanup| format!("{error}; failed to remove incomplete game: {cleanup}"))?;
        return Err(error);
    }

    read_game_info(&game_path)
}

fn initialize_game(
    game_path: &Path,
    scout_type: &str,
    videos: &[PathBuf],
    durations: &[f64],
    season: &Season,
    game_date: Option<String>,
    format: Option<GameFormat>,
    coding_type: &str,
) -> Result<(), String> {
    write_codes(game_path, videos.first().map(PathBuf::as_path), &[])?;
    write_json(&game_path.join("game-metadata.json"), &GameMetadata {
        game_date: game_date.filter(|date| !date.is_empty()),
        season_id: Some(season.id.clone()),
        season_name: Some(season.name.clone()),
        scout_type: Some(scout_type.to_string()),
        videos: Some(videos.to_vec()),
        video_durations: Some(durations.to_vec()),
        format,
        coding_type: Some(coding_type.to_string()),
        ..Default::default()
    })
}

#[tauri::command]
pub async fn open_game(game_path: String) -> Result<GameInfo, String> {
    read_game_info(Path::new(&game_path))
}

/// Points a game at a new video location, keeping all its codes.
#[tauri::command]
pub async fn set_game_video(app: tauri::AppHandle, game_path: String, video_path: String) -> Result<GameInfo, String> {
    let game_path = game_directory(&app, &game_path)?;
    let video_path = PathBuf::from(&video_path);
    if !video_path.is_file() {
        return Err("Video file does not exist".to_string());
    }

    let codes = read_codes(&game_path)?;
    write_codes(&game_path, Some(&video_path), &codes.lines)?;
    let metadata_path = game_path.join("game-metadata.json");
    let mut metadata: GameMetadata = read_json(&metadata_path)?;
    metadata.videos = Some(vec![video_path.clone()]);
    metadata.video_durations = None;
    write_json(&metadata_path, &metadata)?;
    read_game_info(&game_path)
}

/// Renames only the displayed name; the folder (and therefore the game id) never changes.
#[tauri::command]
pub async fn rename_game(app: tauri::AppHandle, game_path: String, new_name: String) -> Result<GameInfo, String> {
    let game_path = game_directory(&app, &game_path)?;
    let name = new_name.trim();
    if name.is_empty() {
        return Err("Game name cannot be empty".to_string());
    }
    let metadata_path = game_path.join("game-metadata.json");
    let mut metadata: GameMetadata = read_json(&metadata_path)?;
    metadata.display_name = Some(name.to_string());
    write_json(&metadata_path, &metadata)?;
    read_game_info(&game_path)
}

fn decode_header(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if let Some(byte) = value.get(i + 1..i + 3).and_then(|hex| u8::from_str_radix(hex, 16).ok()) {
                out.push(byte);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// A recording must be a file this feature created directly inside a game folder.
fn recording_file(app: &tauri::AppHandle, recording_path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(recording_path);
    let valid_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .map_or(false, |n| n.starts_with("recording-") && (n.ends_with(".webm") || n.ends_with(".mp4")));
    let parent = path.parent().ok_or("Invalid recording path")?;
    if !valid_name {
        return Err("Invalid recording file".into());
    }
    game_directory(app, &parent.to_string_lossy())?;
    Ok(path)
}

/// Creates the next numbered recording file (`mp4` or `webm`) inside the game folder.
#[tauri::command]
pub async fn start_game_recording(app: tauri::AppHandle, game_path: String, extension: String) -> Result<String, String> {
    let game_path = game_directory(&app, &game_path)?;
    if extension != "mp4" && extension != "webm" {
        return Err("Unsupported recording format".into());
    }
    let mut number = 1;
    let file = loop {
        let taken = ["mp4", "webm"].iter().any(|ext| game_path.join(format!("recording-{number:03}.{ext}")).exists());
        if !taken {
            break game_path.join(format!("recording-{number:03}.{extension}"));
        }
        number += 1;
    };
    fs::File::create(&file).map_err(|e| format!("Failed to create recording: {e}"))?;
    Ok(file.to_string_lossy().into_owned())
}

/// Appends one raw chunk; the file path travels in the `x-recording-path` header (percent-encoded).
#[tauri::command]
pub async fn append_game_recording(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    use std::io::Write;
    let header = request
        .headers()
        .get("x-recording-path")
        .and_then(|v| v.to_str().ok())
        .ok_or("Missing recording path")?;
    let file = recording_file(&app, &decode_header(header))?;
    let tauri::ipc::InvokeBody::Raw(chunk) = request.body() else {
        return Err("Recording chunk must be raw bytes".into());
    };
    fs::OpenOptions::new()
        .append(true)
        .open(file)
        .and_then(|mut f| f.write_all(chunk))
        .map_err(|e| format!("Failed to write recording: {e}"))
}

/// MediaRecorder writes files without a duration or seek index; a stream-copy remux adds both without re-encoding.
fn make_seekable(file: &Path) -> Result<(), String> {
    let ffmpeg = ffmpeg_path().ok_or("FFmpeg not found")?;
    let extension = file.extension().and_then(|e| e.to_str()).unwrap_or("webm");
    let fixed = file.with_extension(format!("fixed.{extension}"));
    let mut command = new_command(&ffmpeg);
    command
        .args(["-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-fflags", "+genpts", "-i"])
        .arg(file)
        .args(["-c", "copy"]);
    if extension == "mp4" {
        command.args(["-movflags", "+faststart"]);
    }
    let output = command
        .arg(&fixed)
        .output()
        .map_err(|e| format!("Failed to start FFmpeg: {e}"))?;
    if !output.status.success() || fs::metadata(&fixed).map_or(true, |m| m.len() == 0) {
        let _ = fs::remove_file(&fixed);
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    fs::rename(&fixed, file).map_err(|e| format!("Failed to replace recording: {e}"))
}

/// Registers the finished recording as the next video of the game.
#[tauri::command]
pub async fn finish_game_recording(app: tauri::AppHandle, game_path: String, recording_path: String, duration: f64) -> Result<GameInfo, String> {
    let game_path = game_directory(&app, &game_path)?;
    let file = recording_file(&app, &recording_path)?;
    if !file.is_file() || file.parent() != Some(game_path.as_path()) {
        return Err("Recording file not found in this game".into());
    }
    // A failed remux keeps the original, still playable recording
    let target = file.clone();
    let _ = tauri::async_runtime::spawn_blocking(move || make_seekable(&target)).await;
    let metadata_path = game_path.join("game-metadata.json");
    let mut metadata: GameMetadata = read_json(&metadata_path)?;
    let mut videos = metadata.videos.take().unwrap_or_default();
    let mut durations = metadata.video_durations.take().unwrap_or_default();
    durations.resize(videos.len(), 0.0);
    videos.push(file);
    durations.push(duration.max(0.0));
    metadata.videos = Some(videos);
    metadata.video_durations = Some(durations);
    write_json(&metadata_path, &metadata)?;
    read_game_info(&game_path)
}

#[tauri::command]
pub async fn delete_game(app: tauri::AppHandle, game_path: String) -> Result<(), String> {
    let games_dir = get_games_dir(app).await?;
    delete_game_directory(Path::new(&games_dir), Path::new(&game_path))
}

fn delete_game_directory(games_dir: &Path, game_path: &Path) -> Result<(), String> {
    validate_game_directory(games_dir, game_path)?;
    read_game_info(game_path)?;
    fs::remove_dir_all(game_path)
        .map_err(|e| format!("Failed to delete game: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unassigned_games_attach_once_without_changing_codes_or_other_metadata() {
        let directory = std::env::temp_dir().join(format!("scout-season-assignment-test-{}", Uuid::new_v4()));
        let game = directory.join("20261001120000_test_match");
        fs::create_dir_all(&game).unwrap();
        let video = directory.join("source.mp4");
        fs::write(&video, "source video").unwrap();
        write_codes(&game, Some(&video), &[r#"{"type":"rally","id":1}"#.into()]).unwrap();
        let original_codes = fs::read(game.join("codes.txt")).unwrap();
        assert!(read_game_info_with_season(&game, None).unwrap().season_id.is_none());
        assert!(!game.join("game-metadata.json").exists());
        let season = Season { id: "season-a".into(), name: "2026/27".into(), start_date: "".into(), end_date: "".into() };
        let assigned = read_game_info_with_season(&game, Some(&season)).unwrap();
        assert_eq!(assigned.season_id.as_deref(), Some("season-a"));
        assert_eq!(assigned.season_name.as_deref(), Some("2026/27"));
        let path = game.join("game-metadata.json");
        let mut metadata: GameMetadata = read_json(&path).unwrap();
        metadata.season_id = Some(String::new());
        metadata.game_date = Some("2026-09-15T10:30".into());
        metadata.extra.insert("venue".into(), serde_json::json!("Main hall"));
        write_json(&path, &metadata).unwrap();
        read_game_info_with_season(&game, Some(&season)).unwrap();
        let before_switch = fs::read(&path).unwrap();
        let next = Season { id: "season-b".into(), name: "2027/28".into(), start_date: "".into(), end_date: "".into() };
        let retained = read_game_info_with_season(&game, Some(&next)).unwrap();
        assert_eq!(retained.season_id.as_deref(), Some("season-a"));
        assert_eq!(retained.game_date.as_deref(), Some("2026-09-15T10:30"));
        assert_eq!(fs::read(&path).unwrap(), before_switch);
        assert_eq!(read_json::<GameMetadata>(&path).unwrap().extra["venue"], "Main hall");
        assert_eq!(fs::read(game.join("codes.txt")).unwrap(), original_codes);
        assert_eq!(fs::read_to_string(video).unwrap(), "source video");
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn game_formats_need_a_reachable_set_count() {
        let mut format = GameFormat { id: "f".into(), name: "Beach".into(), sets: 3, points_per_set: 21, deciding_set_points: 15, min_difference: 2, sets_to_win: 2 };
        assert!(format.validate().is_ok());
        format.sets_to_win = 4;
        assert!(format.validate().is_err());
        format.sets_to_win = 2;
        format.name = " ".into();
        assert!(format.validate().is_err());
    }

    #[test]
    fn deletion_is_limited_to_one_game_and_keeps_external_video() {
        let directory = std::env::temp_dir().join(format!("scout-delete-test-{}", Uuid::new_v4()));
        let root = directory.join("games");
        let game = root.join("20261001120000_test_match");
        let video = directory.join("source.mp4");
        fs::create_dir_all(&game).unwrap();
        fs::write(&video, "test video").unwrap();
        let season = Season { id: "season-a".into(), name: "2026/27".into(), start_date: "".into(), end_date: "".into() };
        initialize_game(&game, "Video Scout", &[video.clone()], &[1.0], &season, None, None, "Basic").unwrap();
        assert!(delete_game_directory(&root, &root).is_err());
        assert!(delete_game_directory(&root, &directory).is_err());
        assert!(game.join("codes.txt").is_file());
        delete_game_directory(&root, &game).unwrap();
        assert!(!game.exists());
        assert!(root.is_dir());
        assert!(video.is_file());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn corrupt_metadata_is_not_replaced_during_season_assignment() {
        let directory = std::env::temp_dir().join(format!("scout-season-corruption-test-{}", Uuid::new_v4()));
        let game = directory.join("20261001120000_test_match");
        fs::create_dir_all(&game).unwrap();
        write_codes(&game, None, &[]).unwrap();
        let metadata = game.join("game-metadata.json");
        fs::write(&metadata, "{").unwrap();
        let season = Season { id: "season-a".into(), name: "2026/27".into(), start_date: "".into(), end_date: "".into() };
        assert!(read_game_info_with_season(&game, Some(&season)).is_err());
        assert_eq!(fs::read_to_string(metadata).unwrap(), "{");
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn new_games_keep_the_current_season_and_creation_time() {
        let directory = std::env::temp_dir().join(format!("scout-game-test-{}", Uuid::new_v4()));
        let game = directory.join("20261001120000_test_match");
        fs::create_dir_all(&game).unwrap();
        let season = Season { id: "season-a".into(), name: "2026/27".into(), start_date: "".into(), end_date: "".into() };
        initialize_game(&game, "Manual Scout", &[], &[], &season, Some("2026-09-15T10:30".into()), None, "Professional").unwrap();
        let first = read_game_info(&game).unwrap();
        assert_eq!(first.scout_type, "Manual Scout");
        assert!(first.video_found && first.videos.is_empty());
        let second = read_game_info(&game).unwrap();
        assert_eq!(first.season_id.as_deref(), Some("season-a"));
        assert_eq!(first.season_name.as_deref(), Some("2026/27"));
        assert_eq!(first.game_date.as_deref(), Some("2026-09-15T10:30"));
        assert_eq!(first.created_at, second.created_at);
        assert_eq!(
            chrono::DateTime::from_timestamp(first.created_at, 0).unwrap()
                .with_timezone(&Local).format("%Y%m%d%H%M%S").to_string(),
            "20261001120000",
        );
        fs::remove_file(game.join("game-metadata.json")).unwrap();
        let legacy = read_game_info(&game).unwrap();
        assert!(legacy.season_id.is_none());
        assert!(legacy.game_date.is_none());
        assert_eq!(legacy.scout_type, "Video Scout");
        fs::write(game.join("game-metadata.json"), "{broken").unwrap();
        assert!(read_game_info(&game).is_err());
        fs::remove_dir_all(directory).unwrap();
    }
}
