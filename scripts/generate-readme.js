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

function escapeMarkdown(text) {
  return String(text).replace(/([\\`[\]|])/g, "\\$1");
}

function renderLatestProjects(repos) {
  if (!repos.length) return "_No public projects yet._";

  return repos
    .map((repo) => {
      const description = repo.description
        ? ` — ${escapeMarkdown(repo.description)}`
        : "";
      const language = repo.language ? ` · \`${repo.language}\`` : "";
      const updated = repo.pushed_at
        ? ` · updated ${repo.pushed_at.slice(0, 10)}`
        : "";
      return `- **[${escapeMarkdown(repo.name)}](${repo.html_url})**${description}${language}${updated}`;
    })
    .join("\n");
}

async function main() {
  const repos = await fetchLatestRepos();
  const block = [
    START,
    "",
    "## 🆕 Latest Projects",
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
