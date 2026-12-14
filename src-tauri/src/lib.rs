//! Cubicle desktop shell.
//!
//! The window shows the same static app as the web version (`app/`). The one
//! thing the desktop adds is `local_sessions`: it reads the session files that
//! Claude Code (~/.claude/projects) and Codex (~/.codex/sessions) keep on disk,
//! so the app can propose rooms and bots before the office is built.
//! Nothing is sent anywhere: the files are only read and summarised.

use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// How many session files of each tool are read, newest first.
const MAX_FILES: usize = 400;
/// How many lines of one file are read to find its title and project.
const MAX_LINES: usize = 400;
/// A session touched within this many seconds counts as working.
const ACTIVE_SECS: u64 = 300;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct LocalSession {
    /// "Claude Code" or "Codex": the bot type in the app.
    pub tool: String,
    pub id: String,
    pub title: String,
    /// Folder the session ran in.
    pub cwd: String,
    /// Last folder name of `cwd`: the suggested room.
    pub project: String,
    /// Last change of the session file, in milliseconds since 1970.
    pub updated_ms: u64,
    /// "work" when touched in the last few minutes, otherwise "done".
    pub status: String,
    /// Command that reopens the session in a terminal.
    pub resume: String,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn mtime_ms(p: &Path) -> u64 {
    fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// All files under `dir` (recursively) whose name ends with `.jsonl`.
fn jsonl_files(dir: &Path, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 6 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for e in entries.flatten() {
        let p = e.path();
        if p.is_dir() {
            jsonl_files(&p, out, depth + 1);
        } else if p.extension().and_then(|x| x.to_str()) == Some("jsonl") {
            out.push(p);
        }
    }
}

fn newest(mut files: Vec<PathBuf>) -> Vec<(PathBuf, u64)> {
    let mut v: Vec<(PathBuf, u64)> = files
        .drain(..)
        .map(|p| {
            let t = mtime_ms(&p);
            (p, t)
        })
        .collect();
    v.sort_by_key(|f| std::cmp::Reverse(f.1));
    v.truncate(MAX_FILES);
    v
}

fn project_of(cwd: &str) -> String {
    let name = cwd
        .trim_end_matches(['/', '\\'])
        .rsplit(['/', '\\'])
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or("Unsorted");
    // Codex keeps ChatGPT project sessions in folders named after the project id (g-p-<hex>).
    match name.strip_prefix("g-p-") {
        Some(id) if id.len() >= 6 && id.chars().all(|c| c.is_ascii_hexdigit()) => {
            format!("ChatGPT project {}", &id[..6])
        }
        _ => name.to_string(),
    }
}

/// One line, at most 80 characters.
fn tidy(s: &str) -> String {
    let one: String = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if one.chars().count() > 80 {
        let cut: String = one.chars().take(77).collect();
        format!("{cut}...")
    } else {
        one
    }
}

/// Text of a message `content`, which is either a string or a list of parts.
fn text_of(content: &Value) -> Option<String> {
    match content {
        Value::String(s) => Some(s.clone()),
        Value::Array(parts) => parts.iter().find_map(|p| {
            let t = p.get("type").and_then(Value::as_str).unwrap_or("");
            if t == "text" || t == "input_text" {
                p.get("text").and_then(Value::as_str).map(str::to_string)
            } else {
                None
            }
        }),
        _ => None,
    }
}

/// A user message worth using as a title: not a tool result, not injected
/// context (those start with "<"), not empty.
fn usable(s: &str) -> bool {
    let t = s.trim();
    !t.is_empty()
        && !t.starts_with('<')
        && !t.starts_with("Caveat:")
        // Instruction files the tools inject before the first real message.
        && !t.starts_with("# AGENTS.md instructions")
        && !t.starts_with("# CLAUDE.md")
}

fn status_of(updated_ms: u64, now: u64) -> String {
    if now.saturating_sub(updated_ms) <= ACTIVE_SECS * 1000 {
        "work"
    } else {
        "done"
    }
    .to_string()
}

fn lines(p: &Path) -> impl Iterator<Item = Value> {
    let reader = fs::File::open(p).ok().map(BufReader::new);
    reader
        .into_iter()
        .flat_map(|r| r.lines().map_while(Result::ok))
        .take(MAX_LINES)
        .filter_map(|l| serde_json::from_str::<Value>(&l).ok())
}

/// Claude Code: ~/.claude/projects/<folder>/<session id>.jsonl
pub fn read_claude_code(root: &Path, now: u64) -> Vec<LocalSession> {
    let mut files = Vec::new();
    jsonl_files(root, &mut files, 0);
    newest(files)
        .into_iter()
        .filter_map(|(p, t)| {
            let id = p.file_stem()?.to_str()?.to_string();
            let (mut cwd, mut title, mut summary) = (String::new(), None, None);
            for v in lines(&p) {
                if cwd.is_empty() {
                    if let Some(c) = v.get("cwd").and_then(Value::as_str) {
                        cwd = c.to_string();
                    }
                }
                match v.get("type").and_then(Value::as_str) {
                    Some("summary") if summary.is_none() => {
                        summary = v.get("summary").and_then(Value::as_str).map(str::to_string);
                    }
                    Some("user") if title.is_none() => {
                        if v.get("isSidechain").and_then(Value::as_bool) == Some(true) {
                            continue;
                        }
                        title = v
                            .pointer("/message/content")
                            .and_then(text_of)
                            .filter(|s| usable(s));
                    }
                    _ => {}
                }
                if title.is_some() && !cwd.is_empty() && summary.is_some() {
                    break;
                }
            }
            let title = summary.or(title)?;
            Some(LocalSession {
                tool: "Claude Code".into(),
                resume: format!("claude --resume {id}"),
                project: project_of(&cwd),
                title: tidy(&title),
                status: status_of(t, now),
                updated_ms: t,
                cwd,
                id,
            })
        })
        .collect()
}

/// Codex: ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl
pub fn read_codex(root: &Path, now: u64) -> Vec<LocalSession> {
    let mut files = Vec::new();
    jsonl_files(root, &mut files, 0);
    newest(files)
        .into_iter()
        .filter_map(|(p, t)| {
            let (mut id, mut cwd, mut title) = (String::new(), String::new(), None);
            for v in lines(&p) {
                let kind = v.get("type").and_then(Value::as_str).unwrap_or("");
                let payload = v.get("payload").unwrap_or(&Value::Null);
                if kind == "session_meta" {
                    id = payload
                        .get("id")
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    cwd = payload
                        .get("cwd")
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                } else if title.is_none()
                    && payload.get("type").and_then(Value::as_str) == Some("message")
                    && payload.get("role").and_then(Value::as_str) == Some("user")
                {
                    title = payload
                        .get("content")
                        .and_then(text_of)
                        .filter(|s| usable(s));
                }
                if title.is_some() && !id.is_empty() {
                    break;
                }
            }
            if id.is_empty() {
                id = p.file_stem()?.to_str()?.to_string();
            }
            Some(LocalSession {
                tool: "Codex".into(),
                resume: format!("codex resume {id}"),
                project: project_of(&cwd),
                title: tidy(&title?),
                status: status_of(t, now),
                updated_ms: t,
                cwd,
                id,
            })
        })
        .collect()
}

/// Every local session found on this computer, newest first.
#[tauri::command]
fn local_sessions() -> Vec<LocalSession> {
    let Some(home) = dirs::home_dir() else {
        return vec![];
    };
    let now = now_ms();
    let mut all = read_claude_code(&home.join(".claude").join("projects"), now);
    all.extend(read_codex(&home.join(".codex").join("sessions"), now));
    all.sort_by_key(|s| std::cmp::Reverse(s.updated_ms));
    all
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![local_sessions])
        .run(tauri::generate_context!())
        .expect("error while running Cubicle");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("cubicle-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn claude_code_session_is_summarised() {
        let root = tmp("cc");
        let dir = root.join("-home-me-shop");
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("abc-123.jsonl"),
            [
                r#"{"type":"queue-operation"}"#,
                r#"{"type":"user","cwd":"/home/me/shop","message":{"role":"user","content":"<command-name>/clear</command-name>"}}"#,
                r#"{"type":"user","isSidechain":true,"cwd":"/home/me/shop","message":{"role":"user","content":"sub agent prompt"}}"#,
                r#"{"type":"user","cwd":"/home/me/shop","message":{"role":"user","content":[{"type":"text","text":"Fix the   checkout\nbutton"}]}}"#,
                "not json",
            ]
            .join("\n"),
        )
        .unwrap();
        let s = read_claude_code(&root, now_ms());
        assert_eq!(s.len(), 1);
        assert_eq!(s[0].title, "Fix the checkout button");
        assert_eq!(s[0].project, "shop");
        assert_eq!(s[0].status, "work");
        assert_eq!(s[0].resume, "claude --resume abc-123");
    }

    #[test]
    fn claude_code_summary_wins_and_old_is_done() {
        let root = tmp("cc2");
        fs::write(
            root.join("s1.jsonl"),
            [
                r#"{"type":"summary","summary":"Checkout redesign"}"#,
                r#"{"type":"user","cwd":"/w/app/","message":{"content":"hello"}}"#,
            ]
            .join("\n"),
        )
        .unwrap();
        let s = read_claude_code(&root, now_ms() + 3_600_000);
        assert_eq!(s[0].title, "Checkout redesign");
        assert_eq!(s[0].project, "app");
        assert_eq!(s[0].status, "done");
    }

    #[test]
    fn session_without_a_human_message_is_skipped() {
        let root = tmp("cc3");
        fs::write(
            root.join("x.jsonl"),
            r#"{"type":"user","message":{"content":"<system>x</system>"}}"#,
        )
        .unwrap();
        assert!(read_claude_code(&root, now_ms()).is_empty());
    }

    #[test]
    fn codex_session_is_summarised() {
        let root = tmp("cx");
        let dir = root.join("2026").join("12").join("14");
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("rollout-1.jsonl"),
            [
                r#"{"type":"session_meta","payload":{"id":"cx-9","cwd":"C:\\code\\blog"}}"#,
                r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"<environment_context>x</environment_context>"}]}}"#,
                r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"Write the release notes"}]}}"#,
            ]
            .join("\n"),
        )
        .unwrap();
        let s = read_codex(&root, now_ms());
        assert_eq!(s.len(), 1);
        assert_eq!(s[0].id, "cx-9");
        assert_eq!(s[0].project, "blog");
        assert_eq!(s[0].title, "Write the release notes");
        assert_eq!(s[0].resume, "codex resume cx-9");
    }

    #[test]
    fn injected_instructions_are_not_titles_and_chatgpt_projects_get_a_name() {
        let root = tmp("cx2");
        fs::write(
            root.join("rollout-2.jsonl"),
            [
                r#"{"type":"session_meta","payload":{"id":"cx-1","cwd":"/Users/me/.codex/.chatgpt-projects/g-p-6ab8b2d8925c8191be91b7755a3cf7d4"}}"#,
                r##"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"# AGENTS.md instructions for /Users/me/x"}]}}"##,
                r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"Plan the launch"}]}}"#,
            ]
            .join("\n"),
        )
        .unwrap();
        let s = read_codex(&root, now_ms());
        assert_eq!(s[0].title, "Plan the launch");
        assert_eq!(s[0].project, "ChatGPT project 6ab8b2");
        assert_eq!(project_of("/w/g-p-notes"), "g-p-notes");
    }

    #[test]
    fn missing_folders_give_nothing() {
        let p = Path::new("/definitely/not/here");
        assert!(read_claude_code(p, 0).is_empty());
        assert!(read_codex(p, 0).is_empty());
    }

    #[test]
    fn long_titles_are_cut() {
        let t = tidy(&"word ".repeat(40));
        assert_eq!(t.chars().count(), 80);
        assert!(t.ends_with("..."));
    }
}
