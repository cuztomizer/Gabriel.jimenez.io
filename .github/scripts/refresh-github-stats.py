#!/usr/bin/env python3
"""Refresh data/github-stats.json from the GitHub API.

The commit tile is GitHub commit search for author:cuztomizer over the
trailing 365 days (default branch, private repositories included when the
token can see them). That is the figure the page used to round to ~14,000.
Synapse uses the same search API: author:cuztomizer on
americanexpress/synapse, and every commit on that repository. Rank comes
from the contributors API.

Reads STATS_GITHUB_TOKEN from the environment. A classic personal access
token for the cuztomizer account with the `repo` scope is required so
private repositories are included. If the variable is missing or empty,
this exits 0 and leaves the existing JSON in place. The token is never
written to disk or printed.

A new count more than 25% below the previous one is refused. That keeps a
token that cannot see private repositories from replacing the last good
total with a public-only undercount.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

AUTHOR = "cuztomizer"
SYNAPSE = "americanexpress/synapse"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "data", "github-stats.json")
API = "https://api.github.com"
# Commit search rejects a repo qualifier with no other term. This date is
# before the repository existed, so the total is every indexed commit.
SYNAPSE_TOTAL_FROM = "2010-01-01"


def window_start(today: date) -> date:
    return today - timedelta(days=365)


def rank_of(contributors: list, login: str) -> int | None:
    ranked = sorted(contributors, key=lambda c: c.get("contributions") or 0, reverse=True)
    for index, person in enumerate(ranked, start=1):
        if person.get("login") == login:
            return index
    return None


def reject_drop(new: int, old: int | None) -> bool:
    if old is None:
        return False
    return new < old * 0.75


def _request(url: str, token: str):
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "gabrieljimenez-stats",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.load(resp), resp.headers
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace")[:300]
        raise SystemExit("GitHub API HTTP %s for %s: %s" % (err.code, urllib.parse.urlparse(url).path, detail))


def _next(headers) -> str | None:
    link = headers.get("Link") or ""
    for part in link.split(","):
        if 'rel="next"' in part:
            url = part.split(";")[0].strip()
            if url.startswith("<") and url.endswith(">"):
                return url[1:-1]
    return None


def search_count(token: str, query: str) -> int:
    url = API + "/search/commits?" + urllib.parse.urlencode({"q": query, "per_page": "1"})
    body, _headers = _request(url, token)
    if body.get("incomplete_results"):
        raise SystemExit("GitHub commit search returned incomplete results for: " + query)
    count = body.get("total_count")
    if not isinstance(count, int) or count < 1:
        raise SystemExit("GitHub commit search returned no count for: " + query)
    return count


def contributor_rank(token: str) -> int | None:
    url = API + "/repos/%s/contributors?per_page=100&anon=1" % SYNAPSE
    people = []
    while url:
        body, headers = _request(url, token)
        if not isinstance(body, list):
            raise SystemExit("Unexpected contributors response")
        people.extend(body)
        url = _next(headers)
    return rank_of(people, AUTHOR)


def load_previous() -> dict | None:
    try:
        with open(OUT, encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError):
        return None


def main() -> None:
    token = os.environ.get("STATS_GITHUB_TOKEN", "").strip()
    if not token:
        print("STATS_GITHUB_TOKEN is not set. Leaving data/github-stats.json unchanged.")
        return

    today = datetime.now(timezone.utc).date()
    start = window_start(today)
    commits = search_count(token, "author:%s committer-date:>=%s" % (AUTHOR, start.isoformat()))
    author_commits = search_count(token, "repo:%s author:%s" % (SYNAPSE, AUTHOR))
    total_commits = search_count(token, "repo:%s author-date:>=%s" % (SYNAPSE, SYNAPSE_TOTAL_FROM))
    if author_commits > total_commits:
        raise SystemExit("Synapse author commits exceed the repository total; not writing.")
    rank = contributor_rank(token)

    previous = load_previous() or {}
    prev_commits = previous.get("commitsLast12Months")
    prev_synapse = previous.get("synapse") or {}
    if reject_drop(commits, prev_commits if isinstance(prev_commits, int) else None):
        raise SystemExit(
            "Refusing commitsLast12Months=%s; previous was %s. The token may not see private repositories."
            % (commits, prev_commits)
        )
    prev_author = prev_synapse.get("authorCommits")
    if reject_drop(author_commits, prev_author if isinstance(prev_author, int) else None):
        raise SystemExit("Refusing Synapse author commit count %s; previous was %s." % (author_commits, prev_author))
    if rank is None:
        rank = prev_synapse.get("rank") if isinstance(prev_synapse.get("rank"), int) else None

    document = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "commitsLast12Months": commits,
        "commitsAuthor": AUTHOR,
        "commitsWindowStart": start.isoformat(),
        "commitsMeaning": "GitHub commit search for commits authored by cuztomizer on the default branch in the trailing 365 days, including private repositories the token can read.",
        "synapse": {
            "repository": SYNAPSE,
            "author": AUTHOR,
            "authorCommits": author_commits,
            "totalCommits": total_commits,
            "rank": rank,
        },
    }

    def payload(doc: dict) -> tuple:
        syn = doc.get("synapse") or {}
        return (doc.get("commitsLast12Months"), syn.get("authorCommits"), syn.get("totalCommits"), syn.get("rank"))

    if previous and payload(previous) == payload(document):
        print("GitHub stats unchanged (%s commits)." % commits)
        return

    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(document, handle, indent=2)
        handle.write("\n")
    print("Wrote %s commits, Synapse %s of %s (rank %s)." % (commits, author_commits, total_commits, rank))


def _selftest() -> None:
    assert window_start(date(2026, 12, 16)) == date(2025, 12, 16)
    assert rank_of(
        [{"login": "a", "contributions": 10}, {"login": "cuztomizer", "contributions": 257}],
        "cuztomizer",
    ) == 1
    assert rank_of(
        [{"login": "cuztomizer", "contributions": 5}, {"login": "b", "contributions": 9}],
        "cuztomizer",
    ) == 2
    assert rank_of([], "cuztomizer") is None
    assert reject_drop(70, 100) is True
    assert reject_drop(80, 100) is False
    assert reject_drop(13109, None) is False
    print("selftest ok")


if __name__ == "__main__":
    if os.environ.get("STATS_SELFTEST") == "1":
        _selftest()
    else:
        main()
