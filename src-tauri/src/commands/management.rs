use serde::{Deserialize, Serialize};
use std::{collections::HashSet, path::Path};
use super::filesystem::{data_dir, ensure_json_file, read_json, write_json};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Season {
    pub id: String,
    pub name: String,
    pub start_date: String,
    pub end_date: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Person {
    pub id: String,
    pub name: String,
    pub number: String,
    pub role: String,
    pub captain: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Team {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub code: String,
    pub color: String,
    #[serde(default, rename = "seasonId")]
    pub season_id: String,
    pub players: Vec<Person>,
    pub staff: Vec<Person>,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SeasonsFile {
    pub seasons: Vec<Season>,
    pub current_season_id: Option<String>,
}

#[derive(Default, Deserialize, Serialize)]
struct TeamsFile {
    teams: Vec<Team>,
}

pub(crate) fn initialize_management(directory: &Path) -> Result<(), String> {
    ensure_json_file(&directory.join("teams.json"), &TeamsFile::default())?;
    ensure_json_file(&directory.join("seasons.json"), &SeasonsFile::default())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagementData {
    teams: Vec<Team>,
    seasons: Vec<Season>,
    current_season_id: Option<String>,
}

fn validate_seasons(data: &SeasonsFile) -> Result<(), String> {
    let mut ids = HashSet::new();
    for season in &data.seasons {
        if season.id.trim().is_empty() || season.name.trim().is_empty() || !ids.insert(&season.id) {
            return Err("Seasons need unique identifiers and a name".into());
        }
        for date in [&season.start_date, &season.end_date] {
            if !date.is_empty() {
                chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d")
                    .map_err(|_| "Season dates must use YYYY-MM-DD".to_string())?;
            }
        }
        if !season.start_date.is_empty()
            && !season.end_date.is_empty()
            && season.start_date > season.end_date
        {
            return Err("Season end date must not precede its start date".into());
        }
    }
    if data
        .current_season_id
        .as_ref()
        .is_some_and(|id| !ids.contains(id))
    {
        return Err("The current season must exist in the seasons list".into());
    }
    Ok(())
}

pub(super) fn selected_season(app: &tauri::AppHandle) -> Result<Option<Season>, String> {
    let data: SeasonsFile = read_json(&data_dir(app)?.join("seasons.json"))?;
    validate_seasons(&data)?;
    Ok(data.seasons
        .into_iter()
        .find(|season| Some(&season.id) == data.current_season_id.as_ref()))
}

pub(super) fn current_season(app: &tauri::AppHandle) -> Result<Season, String> {
    selected_season(app)?
        .ok_or_else(|| "Set a current season in Management > Seasons before creating a game".into())
}

#[tauri::command]
pub async fn read_management(app: tauri::AppHandle) -> Result<ManagementData, String> {
    let directory = data_dir(&app)?;
    let mut teams: TeamsFile = read_json(&directory.join("teams.json"))?;
    let seasons: SeasonsFile = read_json(&directory.join("seasons.json"))?;
    validate_seasons(&seasons)?;
    // Teams saved before seasons owned them join the current season once.
    if let Some(current) = &seasons.current_season_id {
        if teams.teams.iter().any(|team| team.season_id.is_empty()) {
            for team in teams.teams.iter_mut().filter(|team| team.season_id.is_empty()) {
                team.season_id = current.clone();
            }
            write_json(&directory.join("teams.json"), &teams)?;
        }
    }
    Ok(ManagementData {
        teams: teams.teams,
        seasons: seasons.seasons,
        current_season_id: seasons.current_season_id,
    })
}

#[tauri::command]
pub async fn save_teams(app: tauri::AppHandle, teams: Vec<Team>) -> Result<(), String> {
    let mut ids = HashSet::new();
    for team in &teams {
        if team.id.trim().is_empty() || team.name.trim().is_empty() || !ids.insert(&team.id) {
            return Err("Teams need unique identifiers and a name".into());
        }
        if team.color.len() != 7
            || !team.color.starts_with('#')
            || !team.color[1..].chars().all(|c| c.is_ascii_hexdigit())
        {
            return Err("Team colors must use #RRGGBB".into());
        }
    }
    write_json(&data_dir(&app)?.join("teams.json"), &TeamsFile { teams })
}

#[tauri::command]
pub async fn save_seasons(
    app: tauri::AppHandle,
    seasons: Vec<Season>,
    current_season_id: Option<String>,
) -> Result<(), String> {
    let data = SeasonsFile {
        seasons,
        current_season_id,
    };
    validate_seasons(&data)?;
    write_json(&data_dir(&app)?.join("seasons.json"), &data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn season() -> Season {
        Season {
            id: "season-1".into(),
            name: "2026/27".into(),
            start_date: "2026-09-01".into(),
            end_date: "2027-06-30".into(),
        }
    }

    #[test]
    fn startup_creates_empty_libraries_without_replacing_existing_data() {
        let directory = std::env::temp_dir().join(format!("scout-library-init-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&directory).unwrap();
        initialize_management(&directory).unwrap();
        let teams = directory.join("teams.json");
        let seasons = directory.join("seasons.json");
        assert!(teams.is_file());
        assert!(seasons.is_file());
        assert!(read_json::<TeamsFile>(&teams).unwrap().teams.is_empty());
        let initial: SeasonsFile = read_json(&seasons).unwrap();
        assert!(initial.seasons.is_empty());
        assert!(initial.current_season_id.is_none());
        write_json(&seasons, &SeasonsFile {
            seasons: vec![season()],
            current_season_id: Some("season-1".into()),
        }).unwrap();
        fs::write(&teams, "{broken").unwrap();
        initialize_management(&directory).unwrap();
        assert_eq!(read_json::<SeasonsFile>(&seasons).unwrap().current_season_id.as_deref(), Some("season-1"));
        assert!(read_json::<TeamsFile>(&teams).is_err());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn season_selection_and_dates_are_validated() {
        let mut data = SeasonsFile {
            seasons: vec![season()],
            current_season_id: Some("missing".into()),
        };
        assert!(validate_seasons(&data).is_err());
        data.current_season_id = Some("season-1".into());
        assert!(validate_seasons(&data).is_ok());
        data.seasons[0].end_date = "2026-01-01".into();
        assert!(validate_seasons(&data).is_err());
    }

    #[test]
    fn management_storage_round_trips_updates_and_reports_corruption() {
        let directory =
            std::env::temp_dir().join(format!("scout-management-test-{}", uuid::Uuid::new_v4()));
        let path = directory.join("seasons.json");
        assert!(read_json::<SeasonsFile>(&path).unwrap().seasons.is_empty());
        let mut data = SeasonsFile {
            seasons: vec![season()],
            current_season_id: Some("season-1".into()),
        };
        write_json(&path, &data).unwrap();
        data.seasons[0].name = "Edited season".into();
        write_json(&path, &data).unwrap();
        let restored: SeasonsFile = read_json(&path).unwrap();
        assert_eq!(restored.seasons[0].name, "Edited season");
        assert_eq!(restored.current_season_id.as_deref(), Some("season-1"));
        fs::write(&path, "{broken").unwrap();
        assert!(read_json::<SeasonsFile>(&path).is_err());
        fs::remove_dir_all(directory).unwrap();
    }
}
