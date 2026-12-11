use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use uuid::Uuid;
use super::filesystem::{cache_dir, data_dir};

const FPS: u32 = 30;
const CANCELLED: &str = "Export cancelled";
const PROGRESS_EVENT: &str = "highlights-export-progress";

#[derive(Default)]
pub struct ExportState {
    child: Mutex<Option<Child>>,
    cancelled: AtomicBool,
    running: AtomicBool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportClip {
    video_path: String,
    start: f64,
    end: f64,
    /// Transparent PNG with the code overlay, rendered by the frontend at the output size.
    overlay_png: Option<Vec<u8>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    output_path: String,
    width: u32,
    height: u32,
    clips: Vec<ExportClip>,
}

#[derive(Clone, Serialize)]
struct ExportProgress {
    clip: usize,
    total: usize,
    percent: f64,
}

fn highlights_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = data_dir(app)?.join("highlights");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create highlights folder: {}", e))?;
    Ok(dir)
}

#[tauri::command]
pub fn get_exports_dir(app: AppHandle) -> Result<String, String> {
    let directory = data_dir(&app)?.join("exports");
    fs::create_dir_all(&directory)
        .map_err(|e| format!("Failed to create exports folder: {e}"))?;
    Ok(directory.to_string_lossy().to_string())
}

fn validate_export_destination(directory: &Path, output: &Path) -> Result<(), String> {
    if !output.is_absolute() {
        return Err("Choose an absolute path inside Documents\\ScoutTrainer\\exports".into());
    }
    let root = directory.canonicalize()
        .map_err(|e| format!("Failed to locate exports folder: {e}"))?;
    let parent = output.parent().ok_or("Invalid export path")?.canonicalize()
        .map_err(|e| format!("Failed to locate export destination: {e}"))?;
    if !parent.starts_with(&root) {
        return Err("Export videos must be saved inside Documents\\ScoutTrainer\\exports".into());
    }
    match fs::symlink_metadata(output) {
        Ok(_) => {
            let resolved = output.canonicalize()
                .map_err(|e| format!("Failed to resolve export destination: {e}"))?;
            if !resolved.starts_with(&root) || !resolved.is_file() {
                return Err("Export destination must be a file inside Documents\\ScoutTrainer\\exports".into());
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Failed to read export destination: {error}")),
    }
    Ok(())
}

#[tauri::command]
pub fn validate_export_path(app: AppHandle, path: String) -> Result<String, String> {
    validate_export_destination(Path::new(&get_exports_dir(app)?), Path::new(&path))?;
    Ok(path)
}

/// Creates a dedicated folder inside the exports folder and returns the video path inside it.
#[tauri::command]
pub fn prepare_export_path(app: AppHandle, folder: String, file: String) -> Result<String, String> {
    let valid = |name: &str| {
        !name.is_empty() && name != "." && name != ".." && !name.contains(['/', '\\', ':'])
    };
    if !valid(&folder) || !valid(&file) {
        return Err("Invalid export name".into());
    }
    let exports = PathBuf::from(get_exports_dir(app)?);
    let directory = exports.join(&folder);
    fs::create_dir_all(&directory).map_err(|e| format!("Failed to create the export folder: {e}"))?;
    let output = directory.join(&file);
    validate_export_destination(&exports, &output)?;
    Ok(output.to_string_lossy().to_string())
}

fn project_file(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    // Project ids are UUIDs; anything else could point outside the highlights folder
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err("Invalid highlight project id".to_string());
    }
    Ok(highlights_dir(app)?.join(format!("{}.json", id)))
}

#[tauri::command]
pub async fn list_highlight_projects(app: AppHandle) -> Result<Vec<Value>, String> {
    let dir = highlights_dir(&app)?;
    let entries = fs::read_dir(&dir).map_err(|e| format!("Failed to read highlights folder: {}", e))?;
    let mut projects: Vec<Value> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().and_then(|e| e.to_str()) == Some("json"))
        .filter_map(|path| fs::read_to_string(path).ok())
        .filter_map(|content| serde_json::from_str::<Value>(&content).ok())
        .filter(|project| project["id"].is_string())
        .collect();
    projects.sort_by_key(|p| std::cmp::Reverse(p["updatedAt"].as_i64().unwrap_or(0)));
    Ok(projects)
}

#[tauri::command]
pub async fn save_highlight_project(app: AppHandle, project: Value) -> Result<(), String> {
    let id = project["id"].as_str().ok_or("Highlight project has no id")?;
    let path = project_file(&app, id)?;
    let json = serde_json::to_string_pretty(&project)
        .map_err(|e| format!("Failed to serialize highlight project: {}", e))?;
    fs::write(path, json).map_err(|e| format!("Failed to save highlight project: {}", e))
}

#[tauri::command]
pub async fn delete_highlight_project(app: AppHandle, id: String) -> Result<(), String> {
    let path = project_file(&app, &id)?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| format!("Failed to delete highlight project: {}", e))?;
    }
    Ok(())
}

/// FFmpeg ships next to scout-trainer.exe; in development it is fetched into src-tauri\ffmpeg.
pub(super) fn ffmpeg_path() -> Option<PathBuf> {
    let name = if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" };
    let mut candidates = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join(name));
        }
    }
    candidates.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("ffmpeg").join(name));
    candidates.into_iter().find(|p| p.is_file())
}

#[tauri::command]
pub fn is_ffmpeg_available() -> bool {
    ffmpeg_path().is_some()
}

pub(super) fn new_command(program: &Path) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

fn ffmpeg_command(ffmpeg: &Path) -> Command {
    let mut cmd = new_command(ffmpeg);
    cmd.args(["-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-progress", "pipe:1", "-nostats"]);
    cmd
}

fn has_audio(ffmpeg: &Path, video: &str) -> bool {
    // Without an output file FFmpeg exits with an error, but still prints the stream list
    new_command(ffmpeg)
        .args(["-hide_banner", "-nostdin", "-i", video])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .output()
        .map(|out| String::from_utf8_lossy(&out.stderr).contains("Audio:"))
        .unwrap_or(false)
}

#[allow(clippy::too_many_arguments)]
fn clip_command(
    ffmpeg: &Path,
    clip: &ExportClip,
    overlay: Option<&Path>,
    audio: bool,
    width: u32,
    height: u32,
    encoder: &str,
    output: &Path,
) -> Command {
    let start = clip.start.max(0.0);
    let duration = format!("{:.3}", (clip.end - start).max(0.1));
    let bitrate = if height >= 1080 { "8M" } else { "5M" };

    let mut cmd = ffmpeg_command(ffmpeg);
    cmd.args(["-ss", &format!("{:.3}", start), "-t", &duration, "-i"]).arg(&clip.video_path);

    // Every clip gets the same size, frame rate and audio format so they can be joined without re-encoding
    let mut filter = format!(
        "[0:v]scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps={FPS}",
        w = width,
        h = height
    );
    let mut next_input = 1;
    if let Some(png) = overlay {
        cmd.args(["-loop", "1", "-framerate", &FPS.to_string(), "-i"]).arg(png);
        filter.push_str(&format!(
            "[base];[{n}:v]scale={w}:{h}[ov];[base][ov]overlay=0:0:shortest=1",
            n = next_input,
            w = width,
            h = height
        ));
        next_input += 1;
    }
    filter.push_str(",format=yuv420p[v]");

    let audio_map = if audio {
        "0:a:0".to_string()
    } else {
        cmd.args(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]);
        format!("{}:a", next_input)
    };

    cmd.args(["-filter_complex", &filter, "-map", "[v]", "-map", &audio_map, "-t", &duration])
        .args(["-c:v", encoder, "-b:v", bitrate])
        .args(["-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2"])
        .arg(output);
    cmd
}

/// Runs FFmpeg, reporting progress for stage `stage` of `stages`. The process can be killed by cancel_highlights_export.
fn run_ffmpeg(
    report: &dyn Fn(ExportProgress),
    state: &ExportState,
    mut cmd: Command,
    duration: f64,
    stage: usize,
    stages: usize,
    clips: usize,
) -> Result<(), String> {
    let mut child = cmd
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to start FFmpeg: {}", e))?;
    let stdout = child.stdout.take().ok_or("Failed to read FFmpeg output")?;
    let mut stderr = child.stderr.take().ok_or("Failed to read FFmpeg errors")?;
    let stderr_reader = std::thread::spawn(move || {
        let mut text = String::new();
        let _ = stderr.read_to_string(&mut text);
        text
    });

    *state.child.lock().unwrap_or_else(|e| e.into_inner()) = Some(child);
    if state.cancelled.load(Ordering::SeqCst) {
        if let Some(child) = state.child.lock().unwrap_or_else(|e| e.into_inner()).as_mut() {
            let _ = child.kill();
        }
    }

    for line in BufReader::new(stdout).lines().map_while(Result::ok) {
        if let Some(value) = line.strip_prefix("out_time_us=") {
            if let Ok(us) = value.trim().parse::<f64>() {
                let fraction = (us / 1_000_000.0 / duration.max(0.1)).clamp(0.0, 1.0);
                let percent = (stage as f64 + fraction) / stages as f64 * 100.0;
                report(ExportProgress { clip: (stage + 1).min(clips), total: clips, percent });
            }
        }
    }

    let child = state.child.lock().unwrap_or_else(|e| e.into_inner()).take();
    let status = match child {
        Some(mut child) => child.wait().map_err(|e| format!("FFmpeg failed: {}", e))?,
        None => return Err(CANCELLED.to_string()),
    };
    let errors = stderr_reader.join().unwrap_or_default();

    if state.cancelled.load(Ordering::SeqCst) {
        return Err(CANCELLED.to_string());
    }
    if !status.success() {
        let detail = errors.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("unknown error");
        return Err(format!("FFmpeg failed: {}", detail.trim()));
    }
    Ok(())
}

fn export(report: &dyn Fn(ExportProgress), state: &ExportState, request: &ExportRequest, temp: &Path) -> Result<String, String> {
    let ffmpeg = ffmpeg_path().ok_or("FFmpeg was not found next to Scout Trainer, so videos cannot be exported")?;
    if request.clips.is_empty() {
        return Err("Add at least one rally before exporting".to_string());
    }
    if let Some(missing) = request.clips.iter().find(|c| !Path::new(&c.video_path).is_file()) {
        return Err(format!("Video not found: {}", missing.video_path));
    }
    fs::create_dir_all(temp).map_err(|e| format!("Failed to create a temporary folder: {}", e))?;

    let clips = request.clips.len();
    // One stage per clip, plus joining the clips together
    let stages = clips + 1;
    let mut audio_cache: HashMap<&str, bool> = HashMap::new();
    // Windows' built-in encoder is fast (often hardware); OpenH264 is the software fallback
    let mut encoder = "h264_mf";
    let mut segments = Vec::with_capacity(clips);
    let mut total_duration = 0.0;

    for (index, clip) in request.clips.iter().enumerate() {
        let audio = *audio_cache
            .entry(clip.video_path.as_str())
            .or_insert_with(|| has_audio(&ffmpeg, &clip.video_path));
        let overlay = match &clip.overlay_png {
            Some(png) => {
                let path = temp.join(format!("overlay_{:03}.png", index));
                fs::write(&path, png).map_err(|e| format!("Failed to write overlay: {}", e))?;
                Some(path)
            }
            None => None,
        };
        let segment = temp.join(format!("clip_{:03}.mp4", index));
        let duration = (clip.end - clip.start.max(0.0)).max(0.1);
        total_duration += duration;

        let build = |encoder: &str| {
            clip_command(&ffmpeg, clip, overlay.as_deref(), audio, request.width, request.height, encoder, &segment)
        };
        let mut result = run_ffmpeg(report, state, build(encoder), duration, index, stages, clips);
        // All clips must use the same encoder to be joined, so the fallback is only chosen on the first clip
        if result.is_err() && index == 0 && !state.cancelled.load(Ordering::SeqCst) {
            encoder = "libopenh264";
            result = run_ffmpeg(report, state, build(encoder), duration, index, stages, clips);
        }
        result?;
        segments.push(segment);
    }

    let list = temp.join("clips.txt");
    let list_content: String = segments
        .iter()
        .map(|s| format!("file '{}'\n", s.to_string_lossy().replace('\'', "'\\''")))
        .collect();
    fs::write(&list, list_content).map_err(|e| format!("Failed to write clip list: {}", e))?;

    let joined = temp.join("highlights.mp4");
    let mut cmd = ffmpeg_command(&ffmpeg);
    cmd.args(["-f", "concat", "-safe", "0", "-i"])
        .arg(&list)
        .args(["-c", "copy", "-movflags", "+faststart"])
        .arg(&joined);
    run_ffmpeg(report, state, cmd, total_duration, clips, stages, clips)?;

    // Written to a temporary file first so a failed or cancelled export never leaves a broken video behind
    let output = PathBuf::from(&request.output_path);
    if fs::rename(&joined, &output).is_err() {
        fs::copy(&joined, &output).map_err(|e| format!("Failed to save the video: {}", e))?;
    }
    report(ExportProgress { clip: clips, total: clips, percent: 100.0 });
    Ok(output.to_string_lossy().to_string())
}

/// Cuts each clip with its padding, burns in its overlay, and joins them into one MP4.
#[tauri::command]
pub async fn export_highlights(app: AppHandle, request: ExportRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        validate_export_destination(Path::new(&get_exports_dir(app.clone())?), Path::new(&request.output_path))?;
        let temp = cache_dir(&app)?.join("tmp").join(format!("export-{}", Uuid::new_v4()));
        let state = app.state::<ExportState>();
        if state.running.swap(true, Ordering::SeqCst) {
            return Err("An export is already running".to_string());
        }
        state.cancelled.store(false, Ordering::SeqCst);

        let report = |progress: ExportProgress| {
            let _ = app.emit(PROGRESS_EVENT, progress);
        };
        let result = export(&report, &state, &request, &temp);
        let cleanup = match fs::remove_dir_all(&temp) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(format!("Failed to clean up {}: {error}", temp.display())),
        };
        state.running.store(false, Ordering::SeqCst);
        match (result, cleanup) {
            (result, Ok(())) => result,
            (Ok(output), Err(error)) => Err(format!("Video saved to {output}, but {error}")),
            (Err(error), Err(cleanup)) => Err(format!("{error}; {cleanup}")),
        }
    })
    .await
    .map_err(|e| format!("Export failed: {}", e))?
}

#[tauri::command]
pub fn cancel_highlights_export(state: State<'_, ExportState>) {
    state.cancelled.store(true, Ordering::SeqCst);
    if let Some(child) = state.child.lock().unwrap_or_else(|e| e.into_inner()).as_mut() {
        let _ = child.kill();
    }
}

#[tauri::command]
pub fn open_file(path: String) -> Result<(), String> {
    if !Path::new(&path).is_file() {
        return Err(format!("File not found: {}", path));
    }
    new_command(Path::new("explorer"))
        .arg(&path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open the file: {}", e))
}

#[tauri::command]
pub fn show_in_folder(path: String) -> Result<(), String> {
    if !Path::new(&path).is_file() {
        return Err(format!("File not found: {}", path));
    }
    let mut cmd = new_command(Path::new("explorer"));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // explorer only accepts the path when it is quoted after "/select,"
        cmd.raw_arg(format!("/select,\"{}\"", path));
    }
    #[cfg(not(windows))]
    cmd.arg(&path);
    cmd.spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open the folder: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn export_destinations_stay_in_exports_and_allow_existing_videos() {
        let directory = std::env::temp_dir().join(format!("scout-export-path-test-{}", Uuid::new_v4()));
        let exports = directory.join("exports");
        let nested = exports.join("match");
        fs::create_dir_all(&nested).unwrap();
        assert!(validate_export_destination(&exports, &exports.join("new.mp4")).is_ok());
        assert!(validate_export_destination(&exports, &nested.join("new.mp4")).is_ok());
        let existing = exports.join("existing.mp4");
        fs::write(&existing, "existing video").unwrap();
        assert!(validate_export_destination(&exports, &existing).is_ok());
        assert!(validate_export_destination(&exports, &directory.join("outside.mp4")).is_err());
        assert!(validate_export_destination(&exports, &exports.join("..").join("escape.mp4")).is_err());
        assert!(validate_export_destination(&exports, Path::new("relative.mp4")).is_err());
        assert!(validate_export_destination(&exports, &nested).is_err());
        assert_eq!(fs::read_to_string(existing).unwrap(), "existing video");
        fs::remove_dir_all(directory).unwrap();
    }

    /// Runs a real export when FFmpeg has been fetched (scripts\fetch-ffmpeg.ps1).
    #[test]
    #[ignore]
    fn exports_clips_with_and_without_audio() {
        let ffmpeg = ffmpeg_path().expect("run scripts\\fetch-ffmpeg.ps1 first");
        let dir = std::env::temp_dir().join(format!("scout-trainer-export-test-{}", Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let with_audio = dir.join("with_audio.mp4");
        let silent = dir.join("silent.mkv");
        let status = new_command(&ffmpeg)
            .args(["-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=25:duration=6"])
            .args(["-f", "lavfi", "-i", "sine=duration=6", "-c:v", "libopenh264", "-c:a", "aac"])
            .arg(&with_audio)
            .status()
            .unwrap();
        assert!(status.success());
        let status = new_command(&ffmpeg)
            .args(["-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=640x480:rate=30:duration=6"])
            .args(["-c:v", "libopenh264"])
            .arg(&silent)
            .status()
            .unwrap();
        assert!(status.success());
        assert!(has_audio(&ffmpeg, &with_audio.to_string_lossy()));
        assert!(!has_audio(&ffmpeg, &silent.to_string_lossy()));

        // Semi-transparent overlay, like the lower third drawn by the frontend canvas
        let overlay = dir.join("overlay.png");
        let status = new_command(&ffmpeg)
            .args(["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=red@0.5:s=1920x1080,format=rgba"])
            .args(["-frames:v", "1"])
            .arg(&overlay)
            .status()
            .unwrap();
        assert!(status.success());
        let png = fs::read(&overlay).unwrap();
        let request = ExportRequest {
            output_path: dir.join("out.mp4").to_string_lossy().to_string(),
            width: 1280,
            height: 720,
            clips: vec![
                ExportClip { video_path: with_audio.to_string_lossy().to_string(), start: 1.0, end: 3.0, overlay_png: Some(png) },
                ExportClip { video_path: silent.to_string_lossy().to_string(), start: 2.0, end: 4.5, overlay_png: None },
            ],
        };
        let state = ExportState::default();
        let result = export(&|_| {}, &state, &request, &dir.join("work"));
        assert!(result.is_ok(), "{:?}", result);
        assert!(fs::metadata(&request.output_path).unwrap().len() > 10_000);
        fs::remove_dir_all(dir).unwrap();
    }
}
