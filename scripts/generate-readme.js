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

function escapeHtml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  return String(text).replace(/[&<>"]/g, (c) => map[c]);
}

function renderCell(repo) {
  if (!repo) return '<td width="50%"></td>';
  const description = repo.description ? `${escapeHtml(repo.description)}<br />` : "";
  const meta = [
    repo.language ? `<code>${escapeHtml(repo.language)}</code>` : "",
    repo.pushed_at ? `Updated ${repo.pushed_at.slice(0, 10)}` : "",
  ].filter(Boolean).join(" &nbsp;|&nbsp; ");
  return `<td width="50%" valign="top">
<a href="${repo.html_url}"><b>${escapeHtml(repo.name)}</b></a><br />
${description}<sub>${meta}</sub>
</td>`;
}

function renderLatestProjects(repos) {
  if (!repos.length) return "_No public projects yet._";

  const rows = [];
  for (let i = 0; i < repos.length; i += 2) {
    rows.push(`<tr>\n${renderCell(repos[i])}\n${renderCell(repos[i + 1])}\n</tr>`);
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
    readme = readme.replace(pattern, block);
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
