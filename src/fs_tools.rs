//! File search and token-saving helpers (no dependency on server state).

use serde_json::Value;
use std::{
    fs,
    path::Path,
    process::Stdio,
    time::Duration,
};
use tokio::process::Command;

type E = (i64, String);

const SKIP_DIRS: [&str; 8] = [".git", "target", "node_modules", ".cache", "__pycache__", ".venv", "venv", ".gradle"];

fn flag(args: &Value, key: &str) -> bool {
    args.get(key).and_then(Value::as_bool).unwrap_or(false)
}

pub fn clip_line(s: &str, n: usize) -> String {
    if s.chars().count() <= n {
        return s.to_string();
    }
    let mut o: String = s.chars().take(n).collect();
    o.push('…');
    o
}

fn human(size: u64) -> String {
    if size < 1024 {
        format!("{size}B")
    } else if size < 1024 * 1024 {
        format!("{:.1}K", size as f64 / 1024.0)
    } else {
        format!("{:.1}M", size as f64 / 1048576.0)
    }
}

/// Strip ANSI escapes and collapse carriage-return progress output.
pub fn clean(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut it = s.chars().peekable();
    while let Some(c) = it.next() {
        if c == '\x1b' {
            if it.peek() == Some(&'[') {
                it.next();
                for n in it.by_ref() {
                    if ('@'..='~').contains(&n) {
                        break;
                    }
                }
            }
            continue;
        }
        out.push(c);
    }
    if out.contains('\r') {
        out = out
            .split('\n')
            .map(|l| l.rsplit('\r').find(|p| !p.is_empty()).unwrap_or(""))
            .collect::<Vec<_>>()
            .join("\n");
    }
    out
}

/// Keep the first `head` and last `tail` lines.
pub fn shape(text: String, head: Option<usize>, tail: Option<usize>) -> String {
    let h = head.unwrap_or(0);
    let t = tail.unwrap_or(0);
    if h == 0 && t == 0 {
        return text;
    }
    let lines: Vec<&str> = text.lines().collect();
    if lines.len() <= h + t {
        return text;
    }
    let mut out: Vec<String> = lines[..h].iter().map(|s| s.to_string()).collect();
    out.push(format!("[… {} lines omitted …]", lines.len() - h - t));
    out.extend(lines[lines.len() - t..].iter().map(|s| s.to_string()));
    out.join("\n")
}

pub fn head(text: &str, n: usize) -> String {
    let total = text.lines().count();
    let mut out: Vec<String> = text.lines().take(n).map(|l| clip_line(l, 300)).collect();
    if total > n {
        out.push(format!("[… {} more lines]", total - n));
    }
    out.join("\n")
}

/// read_file with optional start_line/end_line/numbered/max_chars.
pub fn read_range(text: &str, args: &Value) -> String {
    let start = args.get("start_line").and_then(Value::as_u64).map(|v| v.max(1) as usize);
    let end = args.get("end_line").and_then(Value::as_u64).map(|v| v as usize);
    let numbered = flag(args, "numbered");
    let max_chars = args.get("max_chars").and_then(Value::as_u64).unwrap_or(20_000).clamp(500, 200_000) as usize;
    let ranged = start.is_some() || end.is_some();
    if !ranged && !numbered && text.len() <= max_chars {
        return text.to_string();
    }
    let total = text.lines().count();
    let s = start.unwrap_or(1);
    let e = end.unwrap_or(usize::MAX);
    let mut out = String::new();
    let mut last = 0usize;
    let mut cut = false;
    for (i, line) in text.lines().enumerate() {
        let n = i + 1;
        if n < s {
            continue;
        }
        if n > e {
            break;
        }
        let piece = if numbered { format!("{n:>5}| {line}\n") } else { format!("{line}\n") };
        if out.len() + piece.len() > max_chars {
            if out.is_empty() {
                out.push_str(&clip_line(&piece, max_chars));
                out.push('\n');
                last = n;
            }
            cut = true;
            break;
        }
        out.push_str(&piece);
        last = n;
    }
    let mut res = String::new();
    if ranged || cut {
        res.push_str(&format!("[lines {s}-{last} of {total}]\n"));
    }
    res.push_str(&out);
    if cut {
        res.push_str(&format!("[truncated at {max_chars} chars; continue with start_line={}]", last + 1));
    }
    res
}

fn glob_match(p: &[char], t: &[char]) -> bool {
    let (mut pi, mut ti) = (0usize, 0usize);
    let mut star: Option<usize> = None;
    let mut mark = 0usize;
    while ti < t.len() {
        if pi < p.len() && (p[pi] == '?' || p[pi] == t[ti]) {
            pi += 1;
            ti += 1;
        } else if pi < p.len() && p[pi] == '*' {
            star = Some(pi);
            mark = ti;
            pi += 1;
        } else if let Some(sp) = star {
            pi = sp + 1;
            mark += 1;
            ti = mark;
        } else {
            return false;
        }
    }
    while pi < p.len() && p[pi] == '*' {
        pi += 1;
    }
    pi == p.len()
}

fn glob(pattern: &str, text: &str, ignore_case: bool) -> bool {
    let (p, t) = if ignore_case {
        (pattern.to_lowercase(), text.to_lowercase())
    } else {
        (pattern.to_string(), text.to_string())
    };
    let pc: Vec<char> = p.chars().collect();
    let tc: Vec<char> = t.chars().collect();
    glob_match(&pc, &tc)
}

type Visit<'a> = &'a mut dyn FnMut(&Path, bool, u64, usize) -> bool;

fn walk(dir: &Path, depth: usize, max_depth: usize, visited: &mut usize, f: Visit) -> bool {
    let Ok(rd) = fs::read_dir(dir) else {
        return true;
    };
    let mut entries: Vec<_> = rd.flatten().collect();
    entries.sort_by_key(|e| e.file_name());
    for e in entries {
        *visited += 1;
        if *visited > 300_000 {
            return false;
        }
        let Ok(ft) = e.file_type() else {
            continue;
        };
        let name = e.file_name().to_string_lossy().to_string();
        let is_dir = ft.is_dir();
        if is_dir && SKIP_DIRS.contains(&name.as_str()) {
            continue;
        }
        let size = if ft.is_file() { e.metadata().map(|m| m.len()).unwrap_or(0) } else { 0 };
        let path = e.path();
        if !f(&path, is_dir, size, depth) {
            return false;
        }
        if is_dir && depth + 1 < max_depth && !walk(&path, depth + 1, max_depth, visited, f) {
            return false;
        }
    }
    true
}

pub fn find_files(root: &Path, dir: &Path, pattern: &str, kind: &str, max: usize, ignore_case: bool, max_depth: usize) -> String {
    let pat = if pattern.contains('*') || pattern.contains('?') { pattern.to_string() } else { format!("*{pattern}*") };
    let mut out: Vec<String> = Vec::new();
    let mut truncated = false;
    let mut visited = 0usize;
    walk(dir, 0, max_depth, &mut visited, &mut |p: &Path, is_dir: bool, size: u64, _d: usize| {
        let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        let rel = p.strip_prefix(root).unwrap_or(p).to_string_lossy().to_string();
        let subject = if pat.contains('/') { &rel } else { &name };
        let kind_ok = match kind {
            "dir" => is_dir,
            "any" => true,
            _ => !is_dir,
        };
        if kind_ok && glob(&pat, subject, ignore_case) {
            if out.len() >= max {
                truncated = true;
                return false;
            }
            out.push(if is_dir { format!("{rel}/") } else { format!("{rel}  {}", human(size)) });
        }
        true
    });
    if out.is_empty() {
        return "No matches.".to_string();
    }
    let mut s = format!("{} result(s){}\n", out.len(), if truncated { " (truncated; raise max_results or narrow path)" } else { "" });
    s.push_str(&out.join("\n"));
    s
}

pub fn tree(root: &Path, dir: &Path, depth: usize, max: usize) -> String {
    let mut lines: Vec<String> = Vec::new();
    let mut truncated = false;
    let mut visited = 0usize;
    walk(dir, 0, depth, &mut visited, &mut |p: &Path, is_dir: bool, size: u64, d: usize| {
        if lines.len() >= max {
            truncated = true;
            return false;
        }
        let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        let indent = "  ".repeat(d);
        lines.push(if is_dir { format!("{indent}{name}/") } else { format!("{indent}{name} ({})", human(size)) });
        true
    });
    let rel = dir.strip_prefix(root).unwrap_or(dir).to_string_lossy().to_string();
    let mut s = format!("{}/\n", if rel.is_empty() { ".".to_string() } else { rel });
    s.push_str(&lines.join("\n"));
    if truncated {
        s.push_str("\n[truncated; raise max_entries or lower depth]");
    }
    s
}

pub async fn grep(dir: &Path, args: &Value) -> Result<String, E> {
    let pattern = args
        .get("pattern")
        .and_then(Value::as_str)
        .ok_or_else(|| (-32602_i64, "Missing string argument: pattern".to_string()))?;
    let ctx = args.get("context").and_then(Value::as_u64).unwrap_or(0).min(5);
    let max = args.get("max_matches").and_then(Value::as_u64).unwrap_or(50).clamp(1, 500) as usize;

    let mut cmd = Command::new("grep");
    cmd.arg("-rIn").arg("--color=never");
    cmd.arg(if flag(args, "regex") { "-E" } else { "-F" });
    if flag(args, "ignore_case") {
        cmd.arg("-i");
    }
    if flag(args, "files_only") {
        cmd.arg("-l");
    } else if ctx > 0 {
        cmd.arg(format!("-C{ctx}"));
    }
    if let Some(g) = args.get("glob").and_then(Value::as_str) {
        cmd.arg(format!("--include={g}"));
    }
    for d in SKIP_DIRS {
        cmd.arg(format!("--exclude-dir={d}"));
    }
    cmd.arg("-e").arg(pattern).arg("--").arg(".");
    cmd.current_dir(dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let out = tokio::time::timeout(Duration::from_secs(30), cmd.output())
        .await
        .map_err(|_| (-32000_i64, "grep timed out after 30s; narrow path or glob".to_string()))?
        .map_err(|e| (-32000_i64, e.to_string()))?;

    let text = String::from_utf8_lossy(&out.stdout);
    let all: Vec<&str> = text.lines().collect();
    if all.is_empty() {
        if out.status.code() == Some(1) {
            return Ok("No matches.".to_string());
        }
        let err = String::from_utf8_lossy(&out.stderr);
        return Err((-32000, format!("grep failed: {}", err.lines().next().unwrap_or("unknown error"))));
    }
    let mut shown: Vec<String> = all
        .iter()
        .take(max)
        .map(|l| clip_line(l.strip_prefix("./").unwrap_or(l), 300))
        .collect();
    if all.len() > max {
        shown.push(format!("[… {} more lines; raise max_matches or narrow the search]", all.len() - max));
    }
    Ok(shown.join("\n"))
}

pub fn outline(path: &Path, text: &str) -> String {
    let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    let total = text.lines().count();
    let rs = [
        "fn ", "pub fn ", "pub(crate) fn ", "async fn ", "pub async fn ", "struct ", "pub struct ", "enum ", "pub enum ",
        "impl ", "impl<", "trait ", "pub trait ", "mod ", "pub mod ", "const ", "pub const ", "static ", "type ",
        "pub type ", "macro_rules!",
    ];
    let py = ["def ", "async def ", "class "];
    let js = ["function ", "async function ", "export ", "class ", "interface ", "type ", "const ", "let "];
    let go = ["func ", "type ", "package "];
    let mut out = vec![format!("{total} lines")];
    for (i, line) in text.lines().enumerate() {
        let t = line.trim_start();
        if t.is_empty() {
            continue;
        }
        let indent = line.len() - t.len();
        let hit = match ext.as_str() {
            "rs" => indent <= 4 && rs.iter().any(|p| t.starts_with(*p)),
            "py" => indent <= 4 && py.iter().any(|p| t.starts_with(*p)),
            "js" | "ts" | "jsx" | "tsx" | "mjs" => indent == 0 && js.iter().any(|p| t.starts_with(*p)),
            "go" => indent == 0 && go.iter().any(|p| t.starts_with(*p)),
            "md" | "markdown" => t.starts_with('#'),
            "sh" | "bash" => t.starts_with("function ") || (indent == 0 && (t.ends_with("() {") || t.ends_with("(){"))),
            "toml" => t.starts_with('['),
            _ => indent == 0 && (t.ends_with('{') || t.starts_with("class ") || t.starts_with("def ") || t.starts_with("function ")),
        };
        if hit {
            out.push(format!("L{}: {}", i + 1, clip_line(t, 120)));
            if out.len() > 250 {
                out.push("[truncated]".to_string());
                break;
            }
        }
    }
    if out.len() == 1 {
        out.push("(no structure found; use read_file with start_line/end_line)".to_string());
    }
    out.join("\n")
}
