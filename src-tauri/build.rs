fn main() {
    // Make sure a changed icon is re-embedded into the exe
    println!("cargo:rerun-if-changed=icons");
    println!("cargo:rerun-if-changed=tauri.conf.json");
    tauri_build::build()
}
