//! Cubicle desktop shell.
//!
//! The window shows the same static app as the web version (`app/`). The one
//! thing the desktop adds is `local_sessions`: it reads the session files that
//! Claude Code (~/.claude/projects) and Codex (~/.codex/sessions) keep on disk,
//! so the app can propose rooms and bots before the office is built, and it
//! works out each session's status from the end of its file: running, waiting
//! for the user, or done. It also adds up the tokens each session used, by
//! month. `search_sessions` looks for words inside those same conversations.
//! Nothing is sent anywhere: the files are only read.

use serde::Serialize;
use serde_json::Value;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

/// How many session files of each tool are read, newest first.
const MAX_FILES: usize = 400;
/// How many lines of one file are read to find its title and project.
const MAX_LINES: usize = 400;
/// How much of the end of a file is read to find its current state.
const TAIL_BYTES: u64 = 64 * 1024;
const TAIL_MAX: u64 = 1024 * 1024;
/// A turn still in progress and touched within this long counts as working.
const WORKING_MS: u64 = 10 * 60 * 1000;
/// A turn left in progress longer than WORKING_MS but less than this is most
/// likely waiting for an approval; older than this it was abandoned.
const STALLED_MS: u64 = 24 * 60 * 60 * 1000;
/// A finished turn that ends with a question waits for an answer this long.
const QUESTION_MS: u64 = 7 * 24 * 60 * 60 * 1000;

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
    /// "work" (running now), "wait" (needs the user: a question or an
    /// approval) or "done", worked out from the end of the session file.
    pub status: String,
    /// Command that reopens the session in a terminal.
    pub resume: String,
    /// Tokens used, by month ("2026-12"): new input (cached reads left out)
    /// plus output.
    pub usage: BTreeMap<String, u64>,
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

/// Where the last turn of a session stands.
#[derive(Debug, Clone, PartialEq)]
enum Turn {
    /// The model is writing its answer.
    Thinking,
    /// A tool is running, or waiting for the user to approve it.
    Tool,
    /// The model stopped to ask the user something (a question tool).
    Asking,
    /// The model finished; its last words are kept to spot a question.
    Finished(String),
    /// The user interrupted it.
    Aborted,
    /// Nothing recognisable at the end of the file.
    Unknown,
}

fn status_from(turn: Turn, age_ms: u64) -> String {
    let s = match turn {
        Turn::Thinking | Turn::Tool if age_ms <= WORKING_MS => "work",
        Turn::Tool if age_ms <= STALLED_MS => "wait",
        Turn::Asking if age_ms <= QUESTION_MS => "wait",
        Turn::Finished(text) if age_ms <= QUESTION_MS && asks(&text) => "wait",
        Turn::Unknown if age_ms <= 5 * 60 * 1000 => "work",
        _ => "done",
    };
    s.to_string()
}

/// Does the model's last message end by asking the user something?
fn asks(text: &str) -> bool {
    let t = text
        .trim_end()
        .trim_end_matches(['*', '_', '`', ')', '"', '\'', ' ']);
    t.ends_with('?') || t.ends_with('؟')
}

/// The JSON lines in the last `bytes` of a file, oldest first.
fn tail(p: &Path, bytes: u64) -> Vec<Value> {
    let Ok(mut f) = fs::File::open(p) else {
        return vec![];
    };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let start = len.saturating_sub(bytes);
    if f.seek(SeekFrom::Start(start)).is_err() {
        return vec![];
    }
    let mut buf = Vec::new();
    if f.read_to_end(&mut buf).is_err() {
        return vec![];
    }
    let text = String::from_utf8_lossy(&buf);
    let mut lines: Vec<&str> = text.lines().collect();
    if start > 0 && !lines.is_empty() {
        lines.remove(0); // cut in the middle
    }
    lines
        .into_iter()
        .filter_map(|l| serde_json::from_str::<Value>(l).ok())
        .collect()
}

/// All text parts of a message, joined.
fn all_text(content: &Value) -> String {
    match content {
        Value::String(s) => s.clone(),
        Value::Array(parts) => parts
            .iter()
            .filter(|p| {
                matches!(
                    p.get("type").and_then(Value::as_str),
                    Some("text" | "input_text" | "output_text")
                )
            })
            .filter_map(|p| p.get("text").and_then(Value::as_str))
            .collect::<Vec<_>>()
            .join("\n"),
        _ => String::new(),
    }
}

/// Claude Code: the last entry of the main conversation says where the turn is.
fn claude_turn(entries: &[Value]) -> Turn {
    let last = entries.iter().rev().find(|v| {
        matches!(
            v.get("type").and_then(Value::as_str),
            Some("user" | "assistant")
        ) && v.get("isSidechain").and_then(Value::as_bool) != Some(true)
    });
    let Some(v) = last else {
        return Turn::Unknown;
    };
    let content = v.pointer("/message/content").unwrap_or(&Value::Null);
    if v.get("type").and_then(Value::as_str) == Some("user") {
        // A new prompt or a tool result: the model has the turn, unless the user stopped it.
        return if all_text(content).starts_with("[Request interrupted") {
            Turn::Aborted
        } else {
            Turn::Thinking
        };
    }
    let tool = content.as_array().and_then(|parts| {
        parts
            .iter()
            .rev()
            .find(|p| p.get("type").and_then(Value::as_str) == Some("tool_use"))
            .and_then(|p| p.get("name").and_then(Value::as_str))
    });
    match tool {
        Some("AskUserQuestion" | "ExitPlanMode") => Turn::Asking,
        Some(_) => Turn::Tool,
        None if v.pointer("/message/stop_reason").and_then(Value::as_str) == Some("tool_use") => {
            Turn::Tool
        }
        None => Turn::Finished(all_text(content)),
    }
}

/// Codex: turn events and the last agent message say where the turn is.
fn codex_turn(entries: &[Value]) -> Turn {
    let mut said = String::new();
    let mut turn = Turn::Unknown;
    for v in entries {
        let payload = v.get("payload").unwrap_or(&Value::Null);
        let kind = payload.get("type").and_then(Value::as_str).unwrap_or("");
        match (v.get("type").and_then(Value::as_str), kind) {
            // Approval requests are not written to the file, so a long-open turn is treated
            // like a tool waiting for the user.
            (Some("event_msg"), "turn_started" | "task_started") => turn = Turn::Tool,
            (Some("event_msg"), "turn_complete" | "task_complete") => {
                if let Some(m) = payload.get("last_agent_message").and_then(Value::as_str) {
                    said = m.to_string();
                }
                turn = Turn::Finished(said.clone());
            }
            (Some("event_msg"), "turn_aborted") => turn = Turn::Aborted,
            (Some("event_msg"), "agent_message") => {
                said = payload
                    .get("message")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_string();
            }
            (Some("response_item"), "message")
                if payload.get("role").and_then(Value::as_str) == Some("assistant") =>
            {
                said = all_text(payload.get("content").unwrap_or(&Value::Null));
            }
            _ => {}
        }
    }
    turn
}

/// The end of a file: a small piece first, more only when it holds no turn.
fn end_of(p: &Path, turn: fn(&[Value]) -> Turn) -> (Vec<Value>, Turn) {
    let end = tail(p, TAIL_BYTES);
    let t = turn(&end);
    let len = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    if t != Turn::Unknown || len <= TAIL_BYTES {
        return (end, t);
    }
    let end = tail(p, TAIL_MAX);
    let t = turn(&end);
    (end, t)
}

type Parsed = Option<(LocalSession, Turn)>;
type Cache = HashMap<PathBuf, (u64, u64, Parsed)>;

/// Files are parsed again only when they change; the status is worked out fresh each time
/// because it also depends on how long ago the file changed.
fn cached(p: &Path, mtime: u64, now: u64, parse: impl Fn(&Path) -> Parsed) -> Option<LocalSession> {
    static CACHE: OnceLock<Mutex<Cache>> = OnceLock::new();
    let len = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let cache = CACHE.get_or_init(Default::default);
    let hit = cache.lock().ok().and_then(|c| {
        c.get(p)
            .filter(|(m, l, _)| *m == mtime && *l == len)
            .map(|(_, _, v)| v.clone())
    });
    let parsed = match hit {
        Some(v) => v,
        None => {
            let v = parse(p);
            if let Ok(mut c) = cache.lock() {
                c.insert(p.to_path_buf(), (mtime, len, v.clone()));
            }
            v
        }
    };
    let (mut s, turn) = parsed?;
    s.status = status_from(turn, now.saturating_sub(mtime));
    s.updated_ms = mtime;
    Some(s)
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
            let mut s = cached(&p, t, now, parse_claude_code)?;
            s.usage = usage(&p, count_claude);
            Some(s)
        })
        .collect()
}

fn parse_claude_code(p: &Path) -> Parsed {
    let id = p.file_stem()?.to_str()?.to_string();
    let (mut cwd, mut title, mut summary) = (String::new(), None, None);
    for v in lines(p) {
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
    let (end, turn) = end_of(p, claude_turn);
    // A name given to the session (/rename or the app) beats everything else.
    let named = end
        .iter()
        .rev()
        .find_map(|v| match v.get("type").and_then(Value::as_str) {
            Some("custom-title") => v.get("customTitle").and_then(Value::as_str),
            Some("ai-title") => v.get("aiTitle").and_then(Value::as_str),
            _ => None,
        });
    let title = named.map(str::to_string).or(summary).or(title)?;
    Some((
        LocalSession {
            tool: "Claude Code".into(),
            resume: format!("claude --resume {id}"),
            project: project_of(&cwd),
            title: tidy(&title),
            status: String::new(),
            updated_ms: 0,
            usage: BTreeMap::new(),
            cwd,
            id,
        },
        turn,
    ))
}

/// Codex: ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl
pub fn read_codex(root: &Path, now: u64) -> Vec<LocalSession> {
    let mut files = Vec::new();
    jsonl_files(root, &mut files, 0);
    newest(files)
        .into_iter()
        .filter_map(|(p, t)| {
            let mut s = cached(&p, t, now, parse_codex)?;
            s.usage = usage(&p, count_codex);
            Some(s)
        })
        .collect()
}

fn parse_codex(p: &Path) -> Parsed {
    let (mut id, mut cwd, mut title) = (String::new(), String::new(), None);
    for v in lines(p) {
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
    let title = tidy(&title?);
    let (_, turn) = end_of(p, codex_turn);
    Some((
        LocalSession {
            tool: "Codex".into(),
            resume: format!("codex resume {id}"),
            project: project_of(&cwd),
            title,
            status: String::new(),
            updated_ms: 0,
            usage: BTreeMap::new(),
            cwd,
            id,
        },
        turn,
    ))
}

/// What has been counted of one file so far: where reading stopped, the
/// totals by month and the message ids already counted.
#[derive(Default)]
struct Tally {
    offset: u64,
    months: BTreeMap<String, u64>,
    seen: HashSet<String>,
}

fn n(v: &Value, key: &str) -> u64 {
    v.get(key).and_then(Value::as_u64).unwrap_or(0)
}

fn month_of(v: &Value) -> Option<String> {
    let ts = v.get("timestamp").and_then(Value::as_str)?;
    (ts.len() >= 7).then(|| ts[..7].to_string())
}

/// Claude Code writes one line per part of a reply, each with the usage of
/// the whole reply, so a reply is counted once, by its message id.
fn count_claude(v: &Value, t: &mut Tally) {
    if v.get("type").and_then(Value::as_str) != Some("assistant") {
        return;
    }
    let Some(u) = v.pointer("/message/usage") else {
        return;
    };
    if let Some(id) = v.pointer("/message/id").and_then(Value::as_str) {
        if !t.seen.insert(id.to_string()) {
            return;
        }
    }
    let used = n(u, "input_tokens") + n(u, "cache_creation_input_tokens") + n(u, "output_tokens");
    if let (Some(m), true) = (month_of(v), used > 0) {
        *t.months.entry(m).or_default() += used;
    }
}

/// Codex writes a token_count event after each model call; `last_token_usage`
/// is that call alone.
fn count_codex(v: &Value, t: &mut Tally) {
    if v.pointer("/payload/type").and_then(Value::as_str) != Some("token_count") {
        return;
    }
    let Some(u) = v.pointer("/payload/info/last_token_usage") else {
        return;
    };
    let used =
        n(u, "input_tokens").saturating_sub(n(u, "cached_input_tokens")) + n(u, "output_tokens");
    if let (Some(m), true) = (month_of(v), used > 0) {
        *t.months.entry(m).or_default() += used;
    }
}

/// Gives each JSON line written after `offset` to `each`, and returns where
/// reading stopped: the end of the last full line. The rest is read next time.
fn new_lines(p: &Path, offset: u64, mut each: impl FnMut(&Value)) -> u64 {
    let len = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    if len <= offset {
        return offset;
    }
    let Ok(mut f) = fs::File::open(p) else {
        return offset;
    };
    let mut buf = Vec::new();
    if f.seek(SeekFrom::Start(offset)).is_err() || f.read_to_end(&mut buf).is_err() {
        return offset;
    }
    let end = buf.iter().rposition(|b| *b == b'\n').map_or(0, |i| i + 1);
    for line in String::from_utf8_lossy(&buf[..end]).lines() {
        if let Ok(v) = serde_json::from_str::<Value>(line) {
            each(&v);
        }
    }
    offset + end as u64
}

/// Tokens by month for one file. Only the part written since the last call is
/// read, so a long session that keeps growing stays cheap to follow.
fn usage(p: &Path, count: fn(&Value, &mut Tally)) -> BTreeMap<String, u64> {
    static TALLIES: OnceLock<Mutex<HashMap<PathBuf, Tally>>> = OnceLock::new();
    let Ok(mut all) = TALLIES.get_or_init(Default::default).lock() else {
        return BTreeMap::new();
    };
    let t = all.entry(p.to_path_buf()).or_default();
    let len = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    if len < t.offset {
        *t = Tally::default(); // the file was replaced
    }
    t.offset = new_lines(p, t.offset, |v| count(v, t));
    t.months.clone()
}

/// Where one search found its words.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Hit {
    /// The session's id, as in `LocalSession`.
    pub id: String,
    /// "you" or "ai": who wrote the words.
    pub who: String,
    /// A short piece of the message around the words.
    pub snippet: String,
}

/// How many sessions one search returns, newest first.
const MAX_HITS: usize = 60;
/// Letters kept before and after the first word found.
const SNIPPET_BEFORE: usize = 40;
const SNIPPET_AFTER: usize = 100;

/// What was said in one session file so far, and where reading stopped.
#[derive(Default)]
struct Said {
    offset: u64,
    messages: Vec<(bool, String)>, // (the user wrote it, text)
}

/// Text the user or the model wrote in the main conversation, or None for
/// tool calls, tool results, sub-agents and injected context.
fn claude_said(v: &Value) -> Option<(bool, String)> {
    let user = match v.get("type").and_then(Value::as_str) {
        Some("user") => true,
        Some("assistant") => false,
        _ => return None,
    };
    let flag = |k: &str| v.get(k).and_then(Value::as_bool) == Some(true);
    if flag("isSidechain") || flag("isMeta") {
        return None;
    }
    let text = all_text(v.pointer("/message/content")?);
    usable(&text).then_some((user, text))
}

fn codex_said(v: &Value) -> Option<(bool, String)> {
    let payload = v.get("payload")?;
    if v.get("type").and_then(Value::as_str) != Some("response_item")
        || payload.get("type").and_then(Value::as_str) != Some("message")
    {
        return None;
    }
    let user = match payload.get("role").and_then(Value::as_str) {
        Some("user") => true,
        Some("assistant") => false,
        _ => return None,
    };
    let text = all_text(payload.get("content")?);
    usable(&text).then_some((user, text))
}

/// Lower case, letter for letter, so positions stay the same as in `s`.
fn lower(s: &str) -> String {
    s.chars()
        .map(|c| c.to_lowercase().next().unwrap_or(c))
        .collect()
}

/// The words of a message around the first of `words` it holds, on one line.
fn snippet(text: &str, words: &[String]) -> String {
    let low = lower(text);
    let at = words.iter().filter_map(|w| low.find(w)).min().unwrap_or(0);
    let at = low[..at].chars().count();
    let start = at.saturating_sub(SNIPPET_BEFORE);
    let len = at - start + SNIPPET_AFTER;
    let cut: String = text.chars().skip(start).take(len).collect();
    let one = cut.split_whitespace().collect::<Vec<_>>().join(" ");
    let more = text.chars().nth(start + len).is_some();
    format!(
        "{}{one}{}",
        if start > 0 { "…" } else { "" },
        if more { "…" } else { "" }
    )
}

/// The first message with the most of the words, if together the messages hold them all.
fn find_words(messages: &[(bool, String)], words: &[String]) -> Option<(bool, String)> {
    let mut found = vec![false; words.len()];
    let mut best: Option<(usize, usize)> = None; // (words in it, which message)
    for (i, (_, text)) in messages.iter().enumerate() {
        let low = lower(text);
        let mut here = 0;
        for (k, w) in words.iter().enumerate() {
            if low.contains(w) {
                found[k] = true;
                here += 1;
            }
        }
        if here > best.map_or(0, |b| b.0) {
            best = Some((here, i));
        }
        if here == words.len() {
            break;
        }
    }
    let (_, i) = best.filter(|_| found.iter().all(|f| *f))?;
    let (user, text) = &messages[i];
    Some((*user, snippet(text, words)))
}

/// Sessions of one tool whose messages hold every word, as (last change, hit).
/// What was said is kept in memory, so only the first search reads whole files.
fn search_in(
    root: &Path,
    parse: fn(&Path) -> Parsed,
    said: fn(&Value) -> Option<(bool, String)>,
    words: &[String],
) -> Vec<(u64, Hit)> {
    static SAID: OnceLock<Mutex<HashMap<PathBuf, Said>>> = OnceLock::new();
    let mut files = Vec::new();
    jsonl_files(root, &mut files, 0);
    let mut hits = Vec::new();
    for (p, t) in newest(files) {
        let Ok(mut all) = SAID.get_or_init(Default::default).lock() else {
            break;
        };
        let s = all.entry(p.clone()).or_default();
        if fs::metadata(&p).map(|m| m.len()).unwrap_or(0) < s.offset {
            *s = Said::default(); // the file was replaced
        }
        s.offset = new_lines(&p, s.offset, |v| s.messages.extend(said(v)));
        let Some((user, snippet)) = find_words(&s.messages, words) else {
            continue;
        };
        drop(all);
        let Some(session) = cached(&p, t, t, parse) else {
            continue;
        };
        let who = if user { "you" } else { "ai" }.to_string();
        hits.push((
            t,
            Hit {
                id: session.id,
                who,
                snippet,
            },
        ));
    }
    hits
}

/// Sessions under the two folders whose messages hold every word of `query`.
fn search(claude: &Path, codex: &Path, query: &str) -> Vec<Hit> {
    let words: Vec<String> = query.split_whitespace().map(lower).collect();
    if words.is_empty() {
        return vec![];
    }
    let mut hits = search_in(claude, parse_claude_code, claude_said, &words);
    hits.extend(search_in(codex, parse_codex, codex_said, &words));
    hits.sort_by_key(|h| std::cmp::Reverse(h.0));
    hits.truncate(MAX_HITS);
    hits.into_iter().map(|h| h.1).collect()
}

/// Runs off the main thread: the first search reads every session file.
#[tauri::command(async)]
fn search_sessions(query: String) -> Vec<Hit> {
    let Some(home) = dirs::home_dir() else {
        return vec![];
    };
    search(
        &home.join(".claude").join("projects"),
        &home.join(".codex").join("sessions"),
        &query,
    )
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
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![local_sessions, search_sessions])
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

    fn claude_file(name: &str, lines: &[&str]) -> PathBuf {
        let root = tmp(name);
        fs::write(root.join("s.jsonl"), lines.join("\n")).unwrap();
        root
    }
    const PROMPT: &str =
        r#"{"type":"user","cwd":"/w/app","message":{"role":"user","content":"Ship it"}}"#;
    const MIN: u64 = 60 * 1000;

    fn claude_status(name: &str, last: &str, age: u64) -> String {
        let root = claude_file(name, &[PROMPT, last]);
        read_claude_code(&root, now_ms() + age)[0].status.clone()
    }

    #[test]
    fn claude_tool_running_then_waiting_for_approval_then_abandoned() {
        let bash = r#"{"type":"assistant","message":{"role":"assistant","stop_reason":"tool_use","content":[{"type":"tool_use","name":"Bash","input":{}}]}}"#;
        assert_eq!(claude_status("t1", bash, MIN), "work");
        assert_eq!(claude_status("t2", bash, 60 * MIN), "wait");
        assert_eq!(claude_status("t3", bash, 3 * 24 * 60 * MIN), "done");
    }

    #[test]
    fn claude_question_tools_and_questions_need_the_user() {
        let ask = r#"{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","name":"AskUserQuestion","input":{}}]}}"#;
        assert_eq!(claude_status("q1", ask, MIN), "wait");
        let question = r#"{"type":"assistant","message":{"role":"assistant","stop_reason":"end_turn","content":[{"type":"text","text":"Done. Want me to **deploy it?**"}]}}"#;
        assert_eq!(claude_status("q2", question, 30 * MIN), "wait");
        let report = r#"{"type":"assistant","message":{"role":"assistant","stop_reason":"end_turn","content":[{"type":"text","text":"All tests pass."}]}}"#;
        assert_eq!(claude_status("q3", report, MIN), "done");
    }

    #[test]
    fn claude_thinking_is_working_until_it_goes_stale() {
        let result = r#"{"type":"user","message":{"role":"user","content":[{"type":"tool_result","content":"ok"}]}}"#;
        assert_eq!(claude_status("w1", result, MIN), "work");
        assert_eq!(claude_status("w2", result, 60 * MIN), "done");
        let stop = r#"{"type":"user","message":{"role":"user","content":[{"type":"text","text":"[Request interrupted by user]"}]}}"#;
        assert_eq!(claude_status("w3", stop, MIN), "done");
        // Sub-agent entries do not count.
        let side = r#"{"type":"assistant","isSidechain":true,"message":{"role":"assistant","stop_reason":"end_turn","content":[{"type":"text","text":"x"}]}}"#;
        assert_eq!(claude_status("w4", side, MIN), "work");
    }

    #[test]
    fn claude_custom_title_wins() {
        let root = claude_file(
            "ct",
            &[
                PROMPT,
                r#"{"type":"custom-title","customTitle":"Release train"}"#,
            ],
        );
        assert_eq!(read_claude_code(&root, now_ms())[0].title, "Release train");
    }

    #[test]
    fn codex_turns_give_the_status() {
        let meta = r#"{"type":"session_meta","payload":{"id":"c","cwd":"/w/x"}}"#;
        let user = r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"Go"}]}}"#;
        let status = |name: &str, last: &[&str], age: u64| {
            let root = tmp(name);
            let mut l = vec![meta, user];
            l.extend_from_slice(last);
            fs::write(root.join("r.jsonl"), l.join("\n")).unwrap();
            read_codex(&root, now_ms() + age)[0].status.clone()
        };
        let started = r#"{"type":"event_msg","payload":{"type":"turn_started"}}"#;
        assert_eq!(status("c1", &[started], MIN), "work");
        assert_eq!(status("c2", &[started], 60 * MIN), "wait");
        let asked = r#"{"type":"event_msg","payload":{"type":"turn_complete","last_agent_message":"Should I merge it?"}}"#;
        assert_eq!(status("c3", &[started, asked], MIN), "wait");
        let msg = r#"{"type":"response_item","payload":{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Merged."}]}}"#;
        let done = r#"{"type":"event_msg","payload":{"type":"task_complete"}}"#;
        assert_eq!(status("c4", &[started, msg, done], MIN), "done");
        let aborted = r#"{"type":"event_msg","payload":{"type":"turn_aborted"}}"#;
        assert_eq!(status("c5", &[started, aborted], MIN), "done");
    }

    #[test]
    fn only_the_end_of_a_big_file_is_read() {
        let root = tmp("big");
        let filler = format!(
            r#"{{"type":"user","cwd":"/w/big","message":{{"content":"{}"}}}}"#,
            "x".repeat(1000)
        );
        let mut l = vec![PROMPT.to_string()];
        l.extend(std::iter::repeat_n(filler, 400));
        l.push(r#"{"type":"assistant","message":{"stop_reason":"end_turn","content":[{"type":"text","text":"Which option?"}]}}"#.to_string());
        fs::write(root.join("s.jsonl"), l.join("\n")).unwrap();
        assert_eq!(read_claude_code(&root, now_ms())[0].status, "wait");
    }

    #[test]
    fn a_long_tool_run_is_found_past_the_first_piece() {
        // The last conversation entry sits behind 100KB of progress lines.
        let root = tmp("deep");
        let mut l = vec![PROMPT.to_string()];
        l.push(r#"{"type":"assistant","message":{"stop_reason":"end_turn","content":[{"type":"text","text":"Ready?"}]}}"#.to_string());
        let noise = format!(r#"{{"type":"progress","data":"{}"}}"#, "y".repeat(1000));
        l.extend(std::iter::repeat_n(noise, 100));
        fs::write(root.join("s.jsonl"), l.join("\n")).unwrap();
        assert_eq!(read_claude_code(&root, now_ms())[0].status, "wait");
    }

    #[test]
    fn a_changed_file_is_read_again() {
        let root = tmp("change");
        let f = root.join("s.jsonl");
        let ask = r#"{"type":"assistant","message":{"stop_reason":"end_turn","content":[{"type":"text","text":"Which one?"}]}}"#;
        fs::write(&f, format!("{PROMPT}\n{ask}")).unwrap();
        let now = now_ms() + 60_000;
        assert_eq!(read_claude_code(&root, now)[0].status, "wait");
        let answer = r#"{"type":"user","message":{"content":"The first"}}"#;
        fs::write(&f, format!("{PROMPT}\n{ask}\n{answer}")).unwrap();
        assert_eq!(read_claude_code(&root, now)[0].status, "work");
    }

    /// Prints what Cubicle sees on this computer: cargo test -- --ignored --nocapture
    #[test]
    #[ignore]
    fn print_my_sessions() {
        for s in local_sessions() {
            println!("{:5} {:12} {:20} {}", s.status, s.tool, s.project, s.title);
        }
    }

    #[test]
    fn claude_code_tokens_are_counted_once_per_reply_by_month() {
        let root = tmp("cc-usage");
        let f = root.join("u.jsonl");
        let part = |id: &str, ts: &str| {
            format!(
                r#"{{"type":"assistant","timestamp":"{ts}","message":{{"id":"{id}","usage":{{"input_tokens":10,"cache_creation_input_tokens":100,"cache_read_input_tokens":5000,"output_tokens":20}},"content":[{{"type":"text","text":"ok"}}]}}}}"#
            )
        };
        let lines = [
            PROMPT.to_string(),
            part("m1", "2026-11-30T23:00:00Z"),
            part("m2", "2026-12-01T09:00:00Z"),
            part("m2", "2026-12-01T09:00:01Z"),
        ];
        fs::write(&f, lines.join("\n") + "\n").unwrap();
        let u = &read_claude_code(&root, now_ms())[0].usage;
        assert_eq!(u.get("2026-11"), Some(&130));
        assert_eq!(
            u.get("2026-12"),
            Some(&130),
            "the same reply twice counts once"
        );
        // Only what is added later is read, and counted on top.
        let more = part("m3", "2026-12-02T09:00:00Z");
        fs::write(&f, lines.join("\n") + "\n" + &more + "\n").unwrap();
        let u = &read_claude_code(&root, now_ms())[0].usage;
        assert_eq!(u.get("2026-12"), Some(&260));
    }

    #[test]
    fn codex_tokens_are_counted_by_month() {
        let root = tmp("cx-usage");
        let count = |input: u64, cached: u64, out: u64| {
            format!(
                r#"{{"timestamp":"2026-12-03T10:00:00Z","type":"event_msg","payload":{{"type":"token_count","info":{{"total_token_usage":{{"input_tokens":999999}},"last_token_usage":{{"input_tokens":{input},"cached_input_tokens":{cached},"output_tokens":{out}}}}}}}}}"#
            )
        };
        let lines = [
            r#"{"type":"session_meta","payload":{"id":"cx-1","cwd":"/w/blog"}}"#.to_string(),
            r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"Hi"}]}}"#.to_string(),
            count(1000, 800, 50),
            count(500, 0, 10),
            r#"{"timestamp":"2026-12-03T10:00:00Z","type":"event_msg","payload":{"type":"token_count","info":null}}"#.to_string(),
        ];
        fs::write(root.join("r.jsonl"), lines.join("\n") + "\n").unwrap();
        let u = &read_codex(&root, now_ms())[0].usage;
        assert_eq!(u.get("2026-12"), Some(&760));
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

    #[test]
    fn search_looks_inside_the_conversation() {
        let root = tmp("find");
        let (cc, cx) = (root.join("cc"), root.join("cx"));
        fs::create_dir_all(&cc).unwrap();
        fs::create_dir_all(&cx).unwrap();
        let file = cc.join("s-1.jsonl");
        let mut text = [
            r#"{"type":"user","cwd":"/w/shop","message":{"content":"Fix the login"}}"#,
            r#"{"type":"user","isSidechain":true,"message":{"content":"hidden zebra"}}"#,
            r#"{"type":"user","message":{"content":[{"type":"tool_result","content":"zebra output"}]}}"#,
            r#"{"type":"assistant","message":{"content":[{"type":"text","text":"The Stripe webhook\nsigned the wrong body. שלום"}]}}"#,
        ]
        .join("\n");
        text.push('\n');
        fs::write(&file, &text).unwrap();
        fs::write(
            cx.join("r.jsonl"),
            [
                r#"{"type":"session_meta","payload":{"id":"cx-1","cwd":"/w/blog"}}"#,
                r#"{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"Write about webhooks"}]}}"#,
                "",
            ]
            .join("\n"),
        )
        .unwrap();
        let ids = |q: &str| {
            let mut v: Vec<String> = search(&cc, &cx, q).into_iter().map(|h| h.id).collect();
            v.sort();
            v
        };
        assert_eq!(ids("WEBHOOK"), ["cx-1", "s-1"]);
        // The words may be in different messages of one conversation.
        assert_eq!(ids("login stripe"), ["s-1"]);
        assert_eq!(ids("שלום"), ["s-1"]);
        assert!(ids("zebra").is_empty(), "tool results and sub-agents");
        assert!(ids("  ").is_empty());
        let hit = &search(&cc, &cx, "stripe")[0];
        assert_eq!(hit.who, "ai");
        assert_eq!(
            hit.snippet,
            "The Stripe webhook signed the wrong body. שלום"
        );
        // Only what was added is read the next time.
        text.push_str("{\"type\":\"user\",\"message\":{\"content\":\"Now the invoices\"}}\n");
        fs::write(&file, &text).unwrap();
        assert_eq!(ids("invoices"), ["s-1"]);
        assert_eq!(ids("login"), ["s-1"]);
    }

    #[test]
    fn a_snippet_is_cut_around_the_word() {
        let text = format!("{} İstanbul NEEDLE {}", "א".repeat(300), "b ".repeat(300));
        let s = snippet(&text, &["needle".into()]);
        assert!(s.starts_with('…') && s.ends_with('…'));
        assert!(s.contains("İstanbul NEEDLE b"));
        assert!(s.chars().count() < 150);
    }
}
