// Tauri application main entry point
#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]

use scout_trainer::run;

fn main() {
    run()
}
