/**
 * Auto-updates the "Latest Projects" section of the profile README.
 *
 * The curated Developer + AI Creator profile content in README.md is
 * preserved — this script only replaces the block between the
 * LATEST-PROJECTS markers (and inserts that block if it is missing).
 *
 * Run by .github/workflows/update-profile-readme.yml every 12 hours,
 * on manual dispatch, and when this script changes.
 */

const fs = require("fs");
const path = require("path");

const USERNAME = "SABESHAN-M";
const README_PATH = path.join(__dirname, "..", "README.md");
const ASSETS_PATH = path.join(__dirname, "..", "assets");
const START = "<!-- LATEST-PROJECTS:START -->";
const END = "<!-- LATEST-PROJECTS:END -->";
const MAX_PROJECTS = 4;

async function fetchLatestRepos() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": `${USERNAME}-profile-readme`,
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetch(
    `https://api.github.com/users/${USERNAME}/repos?sort=pushed&per_page=30`,
    { headers }
  );
  if (!response.ok) {
    throw new Error(`GitHub API responded ${response.status}`);
  }

  const repos = await response.json();
  return repos
    .filter((repo) => !repo.fork && !repo.archived && repo.name !== USERNAME)
    .slice(0, MAX_PROJECTS);
}

// Escapes text for XML and HTML, after removing characters XML does not allow.
function escapeXml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  return String(text)
    .toWellFormed()
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>"']/g, (c) => map[c]);
}

// Deliberately generous width estimate, so fallback fonts do not overflow.
function textWidth(text, size) {
  let em = 0;
  for (const c of text) {
    if (c.codePointAt(0) > 0x2e7f) em += 1.1;
    else if (/[MWmw@%]/.test(c)) em += 0.95;
    else if (/[ilIjtfr.,:;'!| ]/.test(c)) em += 0.38;
    else if (/[A-Z]/.test(c)) em += 0.74;
    else em += 0.62;
  }
  return em * size;
}

function truncate(text, size, max) {
  if (textWidth(text, size) <= max) return text;
  const chars = Array.from(text);
  while (chars.length && textWidth(chars.join("") + "…", size) > max) chars.pop();
  return chars.join("").trimEnd() + "…";
}

// Wraps to two lines; the second line ends in an ellipsis if text remains.
function wrapTwoLines(text, size, max) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  let first = "";
  while (words.length) {
    const next = first ? `${first} ${words[0]}` : words[0];
    if (textWidth(next, size) > max) break;
    first = next;
    words.shift();
  }
  if (!first) return [truncate(words.join(" "), size, max)];
  return words.length ? [first, truncate(words.join(" "), size, max)] : [first];
}

function renderCard(repo, index) {
  const rocket = '<path d="M20 38c2-16 10-26 26-28-2 16-12 24-26 28zM20 38l-8-8 8-6M20 38l8 8 6-8M14 40l-4 8 8-4"/><circle cx="34" cy="22" r="3"/>';
  const folder = '<path d="M10 16h13l5 6h18v22H10z"/>';
  const name = escapeXml(truncate(repo.name, 28, 420));
  const lines = wrapTwoLines(repo.description || "No description yet.", 19, 520)
    .map((line, i) => `<text x="28" y="${122 + i * 28}" font-size="19" fill="#475569">${escapeXml(line)}</text>`)
    .join("\n");
  const language = truncate(repo.language || "Repository", 16, 200);
  const chip = Math.ceil(textWidth(language, 16)) + 32;
  const updated = repo.pushed_at ? `Updated ${repo.pushed_at.slice(0, 10)}` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="220" viewBox="0 0 580 220" role="img" aria-label="${name}">
<style>text{font-family:'Segoe UI',Helvetica,Arial,sans-serif}</style>
<rect x="2" y="2" width="576" height="216" rx="20" fill="#FFFFFF" stroke="#D4A017" stroke-width="3"/>
<rect x="28" y="24" width="56" height="56" rx="14" fill="${index % 2 ? "#1D4ED8" : "#1E3A8A"}"/>
<g transform="translate(28,24)" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${index % 2 ? folder : rocket}</g>
<text x="102" y="62" font-size="28" font-weight="700" fill="#1D4ED8">${name}</text>
${lines}
<rect x="28" y="170" width="${chip}" height="30" rx="15" fill="#EFF4FF" stroke="#D4A017"/>
<text x="${28 + chip / 2}" y="191" font-size="16" font-weight="600" fill="#1D4ED8" text-anchor="middle">${escapeXml(language)}</text>
<text x="552" y="191" font-size="16" fill="#475569" text-anchor="end">${updated}</text>
</svg>
`;
}

function renderCell(repo, index) {
  if (!repo) return '<td width="50%"></td>';
  const file = `latest-${index + 1}.svg`;
  fs.writeFileSync(path.join(ASSETS_PATH, file), renderCard(repo, index));
  const label = escapeXml(
    [repo.name, repo.description, repo.language].filter(Boolean).join(", ")
  );
  return `<td width="50%"><a href="${repo.html_url}"><img src="assets/${file}" alt="${label}" width="100%" /></a></td>`;
}

function renderLatestProjects(repos) {
  fs.mkdirSync(ASSETS_PATH, { recursive: true });
  // Remove cards left over from a run that had more repositories.
  for (let i = repos.length + 1; i <= MAX_PROJECTS; i++) {
    fs.rmSync(path.join(ASSETS_PATH, `latest-${i}.svg`), { force: true });
  }
  if (!repos.length) return "_No public projects yet._";

  const rows = [];
  for (let i = 0; i < repos.length; i += 2) {
    rows.push(`<tr>\n${renderCell(repos[i], i)}\n${renderCell(repos[i + 1], i + 1)}\n</tr>`);
  }
  return `<table width="100%">\n${rows.join("\n")}\n</table>`;
}

async function main() {
  const repos = await fetchLatestRepos();
  const block = [
    START,
    "",
    '<p align="center"><img src="assets/latest-projects-header.svg" alt="Latest Projects" width="100%" /></p>',
    "",
    renderLatestProjects(repos),
    "",
    END,
  ].join("\n");

  let readme = fs.readFileSync(README_PATH, "utf8");

  if (readme.includes(START) && readme.includes(END)) {
    const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
    readme = readme.replace(pattern, () => block);
  } else if (readme.includes("## 📊 GitHub Analytics")) {
    readme = readme.replace(
      "## 📊 GitHub Analytics",
      `${block}\n\n---\n\n## 📊 GitHub Analytics`
    );
  } else {
    readme = `${readme.trimEnd()}\n\n---\n\n${block}\n`;
  }

  fs.writeFileSync(README_PATH, readme);
  console.log(`README.md updated with ${repos.length} latest project(s).`);
}

main().catch((error) => {
  console.error("Failed to update README:", error.message);
  process.exit(1);
});
