import changelogText from '../../CHANGELOG.md?raw';

export interface Release {
  version: string;
  date: string;
  items: string[];
}

/** Reads "## 1.2.3 – 2026-01-31" headings and "- item" lines from CHANGELOG.md. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^##\s+(\d+\.\d+\.\d+)\s+[–-]\s+(\S+)/.exec(line);
    if (heading) {
      releases.push({ version: heading[1] ?? '', date: heading[2] ?? '', items: [] });
      continue;
    }
    const item = /^-\s+(.+)$/.exec(line);
    const current = releases.at(-1);
    if (item && current) current.items.push(item[1] ?? '');
  }
  return releases;
}

export const releases: readonly Release[] = parseChangelog(changelogText);

/** Releases newer than the version the player last saw, newest first. */
export function releasesSince(seen: string, all: readonly Release[] = releases): Release[] {
  const index = all.findIndex((r) => r.version === seen);
  return index === -1 ? [...all] : all.slice(0, index);
}
