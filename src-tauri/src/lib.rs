mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::highlights::ExportState::default())
        .invoke_handler(tauri::generate_handler![
            commands::games::list_games,
            commands::games::create_game,
            commands::games::open_game,
            commands::games::set_game_video,
            commands::games::delete_game,
            commands::scouting::append_rally,
            commands::scouting::append_set_end,
            commands::scouting::read_codes_file,
            commands::scouting::write_codes_file,
            commands::filesystem::ensure_games_dir,
            commands::filesystem::get_games_dir,
            commands::filesystem::list_game_files,
            commands::filesystem::get_settings_path,
            commands::filesystem::ensure_scout_trainer_dir,
            commands::filesystem::read_settings,
            commands::filesystem::write_settings,
            commands::media::read_video_file,
            commands::media::open_helper,
            commands::highlights::list_highlight_projects,
            commands::highlights::save_highlight_project,
            commands::highlights::delete_highlight_project,
            commands::highlights::is_ffmpeg_available,
            commands::highlights::export_highlights,
            commands::highlights::cancel_highlights_export,
            commands::highlights::open_file,
            commands::highlights::show_in_folder
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

